import { vectorSource, mapResource, refreshSource } from './map-source.js?v=95b15c103252';
import { terrain, labels, nightLayerIds } from './night-style.js?v=95b15c103252';
import { createFacadeLayer } from './facade-shader.js?v=95b15c103252';
import { previewInput } from './ground-preview.js?v=95b15c103252';
import { icon } from './icons.js?v=95b15c103252';
import { satelliteClass } from "../model/satellite-class.js?v=95b15c103252";

import { previewGeometry } from "../model/scene-geometry-adapters.js?v=95b15c103252";
import { dotColor } from "./lux-palette.js?v=95b15c103252";
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, mapCenter } from "../model/atlas-utils.js?v=95b15c103252";

let map = null;
let deckOverlay = null;
let lighting;

export function initLighting() {
  lighting = createFacadeLayer();
  map.addLayer(lighting, labels[0].id);
  return lighting.available;
}
let selectedLampMarker;
let currentGeoJson = null;
let buildingModelVisible = true;
let buildingViewPitch = 40;
let buildingViewMaxPitch;
let tiltButton;
const duration = ms => matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;

function syncTiltControl() {
  const angled = map.getPitch() > 0.1;
  if (tiltButton.dataset.angled === String(angled) && tiltButton.disabled === !buildingModelVisible) return;
  tiltButton.dataset.angled = String(angled);
  tiltButton.textContent = angled ? "2D" : "3D";
  tiltButton.disabled = !buildingModelVisible;
  tiltButton.title = !buildingModelVisible ? "Angled view requires 3D buildings" :
    angled ? "Switch to overhead view" : "Switch to angled view";
  tiltButton.setAttribute("aria-label", tiltButton.title);
}

const BASEMAP_SOURCES = {
  streets: {
    type: "raster",
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    tileSize: 256,
    maxzoom: 19,
    attribution: "© OpenStreetMap contributors"
  },
  satellite: {
    type: "raster",
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
    ],
    tileSize: 256,
    maxzoom: 17,
    attribution: "Tiles © Esri — World Imagery"
  },
  viirs: {
    type: "raster",
    tiles: [
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png"
    ],
    tileSize: 256,
    maxzoom: 8,
    attribution: "NASA GIBS / Black Marble VIIRS"
  }
};

export function initMap(containerId, city, onError) {
  map = new maplibregl.Map({
    container: containerId,
    transformRequest: mapResource,
    center: city.center,
    zoom: city.zoom,
    pitch: city.pitch,
    bearing: city.bearing,
    antialias: true,
    attributionControl: false,
    style: {
      version: 8,
      light: { anchor: 'viewport', position: [1.5, 210, 54], color: '#fcf6ec', intensity: .63 },
      glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
      sources: {
        openmap: vectorSource,
        streets: BASEMAP_SOURCES.streets,
        satellite: BASEMAP_SOURCES.satellite,
        viirs: BASEMAP_SOURCES.viirs
      },
      layers: [
        ...terrain,
        { id: "layer-streets", type: "raster", source: "streets", layout: { visibility: "none" } },
        { id: "layer-satellite", type: "raster", source: "satellite", layout: { visibility: "none" } },
        {
          id: "layer-viirs",
          type: "raster",
          source: "viirs",
          layout: { visibility: "none" },
          paint: { "raster-opacity": 0.48 }
        },
        {
          id: "3d-buildings", source: "openmap", "source-layer": "building",
          type: "fill-extrusion", minzoom: 13,
          paint: {
            "fill-extrusion-color": ["interpolate", ["linear"],
              ["to-number", ["get", "render_height"], ["get", "height"], 0],
              0, "#171b20", 14, "#22272e", 45, "#2c333b", 120, "#3d454d"],
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 0],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.95
          }
        },
        ...labels
      ]
    }
  });
  map.on("error", onError);
  map.once("style.load", () => refreshSource(map, () => buildingCache.clear()));
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 96, unit: "metric" }), "top-left");
  buildingViewPitch = city.pitch || 40;
  const zoomGroup = map.getContainer().querySelector(".maplibregl-ctrl-zoom-in").parentElement;
  for (const [control, symbol] of [["zoom-in", "plus"], ["zoom-out", "minus"], ["compass", "compass"]]) {
    const button = zoomGroup.querySelector(".maplibregl-ctrl-" + control);
    button.querySelector("span").innerHTML = icon(symbol);
  }
  const locate = document.createElement('button');
  locate.type = 'button';
  locate.title = 'Center on observing site';
  locate.setAttribute('aria-label', locate.title);
  locate.innerHTML = icon('locate');
  locate.addEventListener('click', () => document.getElementById('map-container').dispatchEvent(new Event('recenter')));

  tiltButton = document.createElement("button");
  tiltButton.type = "button";
  tiltButton.className = "map-tilt-toggle";

  tiltButton.addEventListener("click", () => {
    map.easeTo({ pitch: map.getPitch() > 0.1 ? 0 : buildingViewPitch, duration: duration(360) });
  });
  const group = (...buttons) => {
    const element = document.createElement('div');
    element.className = zoomGroup.className;
    element.append(...buttons);
    return element;
  };
  zoomGroup.before(group(zoomGroup.querySelector('.maplibregl-ctrl-compass')), group(locate, tiltButton));
  const container = map.getContainer();
  map.on('movestart', () => container.classList.add('exploring'));
  map.on('moveend', () => container.classList.remove('exploring'));
  map.on("pitch", syncTiltControl);
  syncTiltControl();

  return map;
}

export function disposeMap() {
  selectedLampMarker?.remove();
  selectedLampMarker = null;
  map?.remove();
  map = lighting = deckOverlay = tiltButton = currentGeoJson = null;
  buildingModelVisible = true;
  buildingViewPitch = 40;
  buildingCache.clear();
}

export function initSimulationOverlay() {
  if (deckOverlay) return;
  deckOverlay = new deck.MapboxOverlay({
    interleaved: true,
    layers: []
  });
  map.addControl(deckOverlay);
}

export function setBasemap(mode) {
  if (!map?.getLayer("land")) return;
  map.getContainer().dataset.basemap = mode;
  syncBuildingOpacity();
  for (const id of nightLayerIds) {
    const show = mode === 'dark' || (mode === 'satellite' && labels.some(label => label.id === id));
    map.setLayoutProperty(id, "visibility", show ? 'visible' : 'none');
  }
  ["streets", "satellite"].forEach((id) => {
    map.setLayoutProperty(`layer-${id}`, "visibility", id === mode ? "visible" : "none");
  });
}

export function toggleViirsOverlay(enabled) {
  if (!map?.getLayer("layer-viirs")) return;
  map.setLayoutProperty("layer-viirs", "visibility", enabled ? "visible" : "none");
}

export function focusMap(center, options = {}) {
  if (!map) return;
  const sheet = document.getElementById('observing-panel');
  const panel = sheet.getBoundingClientRect();
  const height = parseFloat(sheet.style.getPropertyValue('--target-height')) || panel.height;
  const compact = matchMedia('(max-width: 760px)').matches;
  const timeline = document.getElementById('time-strip');
  const bottomInset = sheet.dataset.level === '0' && timeline.offsetHeight ? innerHeight - timeline.getBoundingClientRect().top : height + 70;
  const rail = sheet.dataset.level === '0' ? 0 : panel.right - 74;
  const top = document.querySelector('.topbar').getBoundingClientRect().bottom + 10;
  const offset = compact ? [0, (top - Math.min(bottomInset, innerHeight * 0.6)) / 2] : [rail / 2, -35];
  map.easeTo({ center, offset, duration: duration(420), ...options });
}

export function moveToCity(city) {
  if (!map) return;
  const center = mapCenter(...city.center);
  if (!center) return;
  buildingCache.clear();
  buildingViewPitch = city.pitch || 40;
  const camera = {
    zoom: Number.isFinite(city.zoom) ? Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), city.zoom)) : 13.8,
    pitch: buildingModelVisible ? buildingViewPitch : 0,
    bearing: city.bearing ?? 0
  };
  focusMap(center, camera);
}

export function setBuildingModelView(showBuildings) {
  if (!map || buildingModelVisible === showBuildings) return;
  if (showBuildings) {
    map.setMaxPitch(buildingViewMaxPitch);
  } else {
    buildingViewPitch = map.getPitch() || buildingViewPitch;
    buildingViewMaxPitch = map.getMaxPitch();
  }
  buildingModelVisible = showBuildings;
  syncBuildingOpacity();
  if (!showBuildings) {
    map.once('moveend', () => {
      if (map && !buildingModelVisible) map.setMaxPitch(0);
    });
  }
  map.easeTo({ pitch: showBuildings ? buildingViewPitch : 0, duration: duration(360) }, { buildingViewSwitch: true });
  syncTiltControl();
}

function syncBuildingOpacity() {
  if (map.getLayer("3d-buildings")) {
    map.setPaintProperty("3d-buildings", "fill-extrusion-opacity", buildingModelVisible ? (map.getContainer().dataset.basemap === "dark" ? 0.95 : 0.36) : 0);
  }
}

export function setQgisGeoJson(geojson) {
  currentGeoJson = geojson;
}

const buildingCache = new Map();
let nextBuildingId = 0;

function ringExtent(ring) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [x, y] of ring) {
    if (x < west) west = x;
    if (x > east) east = x;
    if (y < south) south = y;
    if (y > north) north = y;
  }
  return [west, south, east, north];
}

export function captureBuildingGeometry() {
  const current = new Set();
  const zoomedOut = !map || map.getZoom() < 13;
  const eligible = !zoomedOut && map.getSource("openmap");
  let ready = false;
  if (eligible) {
    try {
      for (const feat of map.querySourceFeatures("openmap", { sourceLayer: "building" })) {
        const baseM = Number(feat.properties?.render_min_height ?? 0);
        const heightM = Number(feat.properties?.render_height ?? feat.properties?.height ?? 0) - baseM;
        if (!Number.isFinite(heightM) || heightM <= 0.5) continue;
        const geom = feat.geometry;
        const polygons = geom?.type === "Polygon" ? [geom.coordinates] :
          geom?.type === "MultiPolygon" ? geom.coordinates : [];
        for (const [ring, ...holes] of polygons) {
          if (!ring || ring.length < 4) continue;
          const key = JSON.stringify([baseM, heightM, ring, holes]);
          if (!buildingCache.has(key)) {
            const building = { id: "tile-" + nextBuildingId++, baseM, heightM, ring, holes, box: ringExtent(ring) };
            try {
              const center = mapCenter(...ring[0]);
              if (!center) continue;
              previewGeometry([building], { lon: center[0], lat: center[1] });
            } catch { continue; }
            buildingCache.set(key, building);
          }
          current.add(buildingCache.get(key).id);
        }
      }
      ready = map.isSourceLoaded("openmap");
    } catch {
    }
  }
  while (buildingCache.size > 20000) buildingCache.delete(buildingCache.keys().next().value);
  return { buildings: [...buildingCache.values()], current, ready, zoomedOut };
}

function groundLightLayer(fixture, trace) {
  const { lon, lat } = fixture;
  const metresPerLon = metresPerDegreeLon(lat);
  const data = trace.dots;
  return new deck.ScatterplotLayer({
    id: "ground-illuminance-" + fixture.id,
    beforeId: "3d-buildings",
    data,
    filled: true,
    radiusUnits: "meters",
    getPosition: ({ x, y }) => [lon + x / metresPerLon, lat + y / METRES_PER_DEGREE_LAT, 0.05],
    getRadius: dot => dot.radiusM,
    getFillColor: dot => dotColor(dot, trace.flux),
    updateTriggers: { getFillColor: trace.flux }
  });
}

export function updateSimulationLayers({
  city, traces, buildings, dim, streetMode, previewOptions, onSelectFixture, onSelectPolygon, selectedFixtureId = null, simulationVisible = true
}) {
  const selected = city.fixtures.find(f => f.id === selectedFixtureId);
  if (!selected) {
    selectedLampMarker?.remove();
    selectedLampMarker = null;
  } else if (map) {
    if (!selectedLampMarker) {
      const ring = document.createElement('span');
      ring.className = 'lamp-selection';
      ring.setAttribute('aria-hidden', 'true');
      selectedLampMarker = new maplibregl.Marker({ element: ring })
        .setLngLat([selected.lon, selected.lat]).addTo(map);
    } else {
      selectedLampMarker.setLngLat([selected.lon, selected.lat]);
    }
  }
  if (lighting?.available) lighting.update({
    inputs: city.fixtures.map(f => previewInput(f, dim, previewOptions)), buildings,
    traces, mode: streetMode, visible: simulationVisible, revealMs: duration(160)
  });
  if (!deckOverlay) return;
  const layers = [];

  {
    const lightPoles = [];
    const lightHeads = [];
    for (const [index, f] of city.fixtures.entries()) {
      const h = Math.max(1, f.heightM || 10);
      const trace = traces[index];
      if (!lighting?.available && simulationVisible && trace?.flux && trace.dots.length) layers.push(groundLightLayer(f, trace));
      lightPoles.push({
        source: [f.lon, f.lat, 0],
        target: [f.lon, f.lat, h],
        isSelected: f.id === selectedFixtureId
      });
      lightHeads.push({
        fixture: f,
        position: [f.lon, f.lat, h],
        isSelected: f.id === selectedFixtureId
      });
    }

    const fxTrigger = (city.fixtures || [])
      .map((f) => `${f.id}:${f.lon}:${f.lat}:${f.heightM}:${f.ufr}`)
      .join("|");

    layers.push(
      new deck.LineLayer({
        id: "light-poles",
        visible: true,
        data: lightPoles,
        getSourcePosition: (d) => d.source,
        getTargetPosition: (d) => d.target,
        getWidth: 4,
        widthUnits: "pixels",
        getColor: (d) => (d.isSelected ? [255, 184, 107, 250] : [220, 225, 235, 235]),
        updateTriggers: {
          getSourcePosition: fxTrigger,
          getTargetPosition: fxTrigger,
          getColor: selectedFixtureId
        }
      }),
      new deck.ScatterplotLayer({
        id: "light-heads",
        visible: true,
        pickable: true,
        data: lightHeads,
        stroked: true,
        filled: true,
        radiusMinPixels: 4,
        radiusMaxPixels: 9,
        lineWidthMinPixels: 1.5,
        getPosition: (d) => d.position,
        getRadius: (d) => (d.isSelected ? 2.2 : 1.6),
        getFillColor: d => d.fixture.enabled !== false && d.fixture.dim > 0 && dim > 0 ? [255, 184, 107, 255] : [70, 80, 94, 255],
        getLineColor: (d) => (d.isSelected ? [255, 184, 107, 255] : [255, 255, 255, 220]),
        updateTriggers: {
          getPosition: fxTrigger,
          getRadius: selectedFixtureId,
          getFillColor: [dim, ...city.fixtures.map(f => f.enabled && f.dim)],
          getLineColor: selectedFixtureId
        },
        onClick: (info) => {
          if (info.object) onSelectFixture?.(info.object.fixture);
        }
      })
    );
  }

  if (currentGeoJson) {
    layers.push(
      new deck.GeoJsonLayer({
        id: "qgis-geojson-layer",
        data: currentGeoJson,
        pickable: true,
        stroked: true,
        filled: true,
        lineWidthMinPixels: 2,
        getFillColor: feature => satelliteClass(feature.properties)?.color ?? [0, 113, 227, 45],
        getLineColor: [56, 189, 248, 220],
        onClick: (info) => {
          if (info.object && onSelectPolygon) onSelectPolygon(info.object);
        }
      })
    );
  }

  deckOverlay.setProps({ layers });
  map?.triggerRepaint();
}
