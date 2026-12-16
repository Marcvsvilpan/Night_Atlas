import { terrain, labels, nightLayerIds } from './night-style.js';
import { icon } from './icons.js';
import { satelliteClass } from "../model/satellite-class.js";
// MapLibre GL JS + deck.gl + NASA GIBS VIIRS

import { previewGeometry } from "../model/scene-geometry-adapters.js";
import { sampleLuxDots } from "./lux-palette.js";
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, mapCenter } from "../model/atlas-utils.js";

let map = null;
let deckOverlay = null;
let selectedLampMarker;
let currentGeoJson = null;
let buildingModelVisible = true;
let buildingViewPitch = 40;
let buildingViewMaxPitch;
let tiltButton;

function syncTiltControl() {
  const angled = map.getPitch() > 0.1;
  tiltButton.setAttribute("aria-pressed", String(angled));
  const next = angled ? "2D" : "3D";
  if (tiltButton.textContent !== next) tiltButton.textContent = next;
  tiltButton.disabled = !buildingModelVisible;
  tiltButton.title = !buildingModelVisible ? "Angled view requires 3D buildings" :
    angled ? "Switch to overhead view" : "Switch to angled view";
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
    center: city.center,
    zoom: city.zoom,
    pitch: 0,
    bearing: city.bearing,
    antialias: true,
    attributionControl: false,
    style: {
      version: 8,
      glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
      sources: {
        openmap: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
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
            "fill-extrusion-color": "#424751",
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 0],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.78
          }
        },
        ...labels
      ]
    }
  });
  map.on("error", onError);
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 96, unit: "metric" }), "bottom-left");
  const zoomGroup = map.getContainer().querySelector(".maplibregl-ctrl-zoom-in").parentElement;
  // Keep MapLibre's keyboard, drag and disabled-state handling on the original buttons.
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
  zoomGroup.prepend(locate);
  tiltButton = document.createElement("button");
  tiltButton.type = "button";
  tiltButton.className = "map-tilt-toggle";
  tiltButton.setAttribute("aria-label", "Angled map view");

  tiltButton.addEventListener("click", () => {
    map.easeTo({ pitch: map.getPitch() > 0.1 ? 0 : buildingViewPitch, duration: 420 });
  });
  zoomGroup.append(tiltButton);
  map.on("pitch", syncTiltControl);
  syncTiltControl();


  return map;
}

export function disposeMap() {
  selectedLampMarker?.remove();
  selectedLampMarker = null;
  map?.remove();
  map = deckOverlay = tiltButton = currentGeoJson = null;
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
  for (const id of nightLayerIds) {
    map.setLayoutProperty(id, "visibility", mode === 'dark' ? 'visible' : 'none');
  }
  ["streets", "satellite"].forEach((id) => {
    map.setLayoutProperty(`layer-${id}`, "visibility", id === mode ? "visible" : "none");
  });
}

export function toggleViirsOverlay(enabled) {
  if (!map?.getLayer("layer-viirs")) return;
  map.setLayoutProperty("layer-viirs", "visibility", enabled ? "visible" : "none");
}

// Offset camera targets into the visible map without resizing its canvas.
export function focusMap(center, options = {}) {
  if (!map) return;
  const sheet = document.getElementById('observing-panel');
  const panel = sheet.getBoundingClientRect();
  const height = parseFloat(sheet.style.getPropertyValue('--target-height')) || panel.height;
  const compact = matchMedia('(max-width: 760px)').matches;
  const offset = compact ? [0, -Math.min(height + 70, innerHeight * 0.6) / 2] : [panel.right / 2, -35];
  map.easeTo({ center, offset, duration: 480, ...options });
}

export function moveToCity(city) {
  if (!map) return;
  // Cached walls belong to the previous location. Keep only what the new tiles load.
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
  map.easeTo({ pitch: showBuildings ? buildingViewPitch : 0, duration: 380 }, { buildingViewSwitch: true });
  syncTiltControl();
}

function syncBuildingOpacity() {
  // Keep the source in use so geometry can still load in the open-space view.
  if (map.getLayer("3d-buildings")) {
    map.setPaintProperty("3d-buildings", "fill-extrusion-opacity", buildingModelVisible ? 0.78 : 0);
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
        const heightM = Number(feat.properties?.render_height ?? feat.properties?.height ?? 0);
        if (!Number.isFinite(heightM) || heightM <= 0.5) continue;
        const geom = feat.geometry;
        const polygons = geom?.type === "Polygon" ? [geom.coordinates] :
          geom?.type === "MultiPolygon" ? geom.coordinates : [];
        for (const [ring] of polygons) {
          if (!ring || ring.length < 4) continue;
          const key = JSON.stringify([heightM, ring]);
          if (!buildingCache.has(key)) {
            const building = { id: "tile-" + nextBuildingId++, heightM, ring, box: ringExtent(ring) };
            // Tile clipping can produce degenerate rings. Keep them out of the strict scene solver.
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
      // Source can be unavailable during style initialization.
    }
  }
  // Retain walls when the camera crops them out at close zoom.
  while (buildingCache.size > 20000) buildingCache.delete(buildingCache.keys().next().value);
  return { buildings: [...buildingCache.values()], current, ready, zoomedOut };
}

const groundDotCache = new WeakMap();

function groundLightLayer(fixture, trace) {
  const { lon, lat } = fixture;
  const metresPerLon = metresPerDegreeLon(lat);
  let data = groundDotCache.get(trace);
  if (!data) data = sampleLuxDots(trace.groundRadiusM, (radius, x, y, dotRadiusM) => {
    const direct = trace.shadowedAt(x, y, dotRadiusM) ? 0 : trace.directLuxAt(radius);
    return direct + (trace.reflectedLuxAt?.(x, y) ?? 0);
  });
  groundDotCache.set(trace, data);
  return new deck.ScatterplotLayer({
    id: "ground-illuminance-" + fixture.id,
    beforeId: "3d-buildings",
    data,
    filled: true,
    radiusUnits: "meters",
    getPosition: ({ x, y }) => [lon + x / metresPerLon, lat + y / METRES_PER_DEGREE_LAT, 0.05],
    getRadius: dot => dot.radiusM,
    getFillColor: dot => dot.color
  });
}

export function updateSimulationLayers({
  city, traces, onSelectFixture, onSelectPolygon, selectedFixtureId = null, simulationVisible = true
}) {
  // Keep the selected ground position legible even behind an extrusion or
  // while the optional lighting renderer is loading.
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
  if (!deckOverlay) return;
  const layers = [];

  {
    const lightPoles = [];
    const lightHeads = [];
    const rayParticles = [];
    for (const [index, f] of city.fixtures.entries()) {
      const h = Math.max(1, f.heightM || 10);
      const { cct } = f;
      const trace = traces[index];
      if (simulationVisible && trace?.groundCells.length) layers.push(groundLightLayer(f, trace));
      lightPoles.push({
        source: [f.lon, f.lat, 0],
        target: [f.lon, f.lat, h],
        isSelected: f.id === selectedFixtureId
      });
      lightHeads.push({
        fixture: f,
        position: [f.lon, f.lat, h],
        cct,
        isSelected: f.id === selectedFixtureId
      });
      const hits = f.id === selectedFixtureId ? trace?.rayHits ?? [] : [];
      for (let i = 0; i < hits.length; i += 4) {
        const hit = hits[i];
        if (hit.hitWall) rayParticles.push({ position: [hit.lon, hit.lat, hit.z] });
      }
    }

    const fxTrigger = (city.fixtures || [])
      .map((f) => `${f.id}:${f.lon}:${f.lat}:${f.heightM}:${f.ufr}:${f.cct}`)
      .join("|");

    layers.push(
      new deck.ScatterplotLayer({
        id: "ray-hit-particles",
        visible: simulationVisible,
        data: rayParticles,
        filled: true,
        radiusMinPixels: 1,
        radiusMaxPixels: 4,
        getPosition: (d) => d.position,
        getRadius: 0.35,
        getFillColor: [255, 218, 166, 155]
      }),
      new deck.LineLayer({
        id: "light-poles",
        visible: true,
        data: lightPoles,
        getSourcePosition: (d) => d.source,
        getTargetPosition: (d) => d.target,
        getWidth: 4,
        widthUnits: "pixels",
        getColor: (d) => (d.isSelected ? [244, 190, 122, 250] : [220, 225, 235, 235]),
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
        getFillColor: (d) => (d.cct <= 2800 ? [253, 224, 71, 255] : [186, 230, 253, 255]),
        getLineColor: (d) => (d.isSelected ? [244, 190, 122, 255] : [255, 255, 255, 220]),
        updateTriggers: {
          getPosition: fxTrigger,
          getRadius: selectedFixtureId,
          getFillColor: `${fxTrigger}`,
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
