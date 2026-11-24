// MapLibre GL JS + deck.gl + NASA GIBS VIIRS

import { sampleLuxDots } from "./lux-palette.js";
import { previewGroundIlluminanceAt } from "./atlas-preview-physics.js";
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon } from "./atlas-utils.js";

let map = null;
let deckOverlay = null;
let currentGeoJson = null;
let buildingModelVisible = true;
let buildingViewPitch = 40;
let buildingViewMaxPitch;
let locationFade;

const BASEMAP_SOURCES = {
  dark: {
    type: "raster",
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
    ],
    tileSize: 256,
    maxzoom: 16,
    attribution: "Tiles © Esri — Dark Gray Canvas"
  },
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

export function initMap(containerId, city) {
  map = new maplibregl.Map({
    container: containerId,
    center: city.center,
    zoom: city.zoom,
    pitch: city.pitch,
    bearing: city.bearing,
    antialias: true,
    style: {
      version: 8,
      sources: {
        dark: BASEMAP_SOURCES.dark,
        streets: BASEMAP_SOURCES.streets,
        satellite: BASEMAP_SOURCES.satellite,
        viirs: BASEMAP_SOURCES.viirs,
        openmap: {
          type: "vector",
          url: "https://tiles.openfreemap.org/planet"
        }
      },
      layers: [
        { id: "layer-dark", type: "raster", source: "dark", layout: { visibility: "visible" } },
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
          id: "3d-buildings",
          source: "openmap",
          "source-layer": "building",
          type: "fill-extrusion",
          minzoom: 13,
          paint: {
            "fill-extrusion-color": "#1c212b",
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.78
          }
        }
      ]
    }
  });

  map.once("load", syncBuildingOpacity);
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");

  deckOverlay = new deck.MapboxOverlay({
    interleaved: true,
    layers: []
  });
  map.addControl(deckOverlay);

  return map;
}

export function setBasemap(mode) {
  if (!map?.getLayer("layer-dark")) return;
  ["dark", "streets", "satellite"].forEach((id) => {
    map.setLayoutProperty(`layer-${id}`, "visibility", id === mode ? "visible" : "none");
  });
}

export function toggleViirsOverlay(enabled) {
  if (!map?.getLayer("layer-viirs")) return;
  map.setLayoutProperty("layer-viirs", "visibility", enabled ? "visible" : "none");
}

export function moveToCity(city) {
  if (!map) return;
  // Cached walls belong to the previous location. Keep only what the new tiles load.
  buildingCache.clear();
  buildingViewPitch = city.pitch || 40;
  const camera = {
    center: city.center,
    zoom: city.zoom ?? 13.8,
    pitch: buildingModelVisible ? buildingViewPitch : 0,
    bearing: city.bearing ?? 0
  };
  locationFade?.cancel();
  locationFade = null;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const canvas = map.getCanvasContainer();
    locationFade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 180,
      easing: 'ease-in',
      fill: 'forwards'
    });
    locationFade.onfinish = () => {
      map.jumpTo(camera);
      locationFade.cancel();
      locationFade = canvas.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 180,
        easing: 'ease-out'
      });
    };
    return;
  }
  const destination = maplibregl.LngLat.convert(camera.center);
  const distanceM = map.getCenter().distanceTo(destination);
  // Keep nearby hops at a regional scale and let intercontinental trips show the world.
  const overviewZoom = Math.max(1.5, Math.min(10, Math.log2(4_000_000 / Math.max(1, distanceM))));
  map.flyTo({
    ...camera,
    minZoom: overviewZoom,
    duration: 2800,
    easing: (t) => t * t * (3 - 2 * t),
    essential: false
  });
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
  map.jumpTo({ pitch: showBuildings ? buildingViewPitch : 0 }, { buildingViewSwitch: true });
  if (!showBuildings) map.setMaxPitch(0);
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
        const heightM = Number(feat.properties?.render_height ?? feat.properties?.height ?? 10);
        if (!Number.isFinite(heightM) || heightM <= 0.5) continue;
        const geom = feat.geometry;
        const polygons = geom?.type === "Polygon" ? [geom.coordinates] :
          geom?.type === "MultiPolygon" ? geom.coordinates : [];
        for (const [ring] of polygons) {
          if (!ring || ring.length < 4) continue;
          const key = JSON.stringify([heightM, ring]);
          if (!buildingCache.has(key)) buildingCache.set(key, { heightM, ring, box: ringExtent(ring) });
          current.add(buildingCache.get(key));
        }
      }
      ready = map.isSourceLoaded("openmap");
    } catch {
      // Source can be unavailable during style initialization.
    }
  }
  // Retain walls when the camera crops them out at close zoom.
  while (buildingCache.size > 20000) buildingCache.delete(buildingCache.keys().next().value);
  return { buildings: [...new Set([...buildingCache.values(), ...current])], current, ready, zoomedOut };
}

function groundLightLayer(fixture, trace, dim) {
  const { lon, lat } = fixture;
  const metresPerLon = metresPerDegreeLon(lat);
  const data = sampleLuxDots(trace.groundRadiusM, radius =>
    previewGroundIlluminanceAt(radius, fixture.heightM, fixture.wattage, fixture.efficacyLmW,
      dim, fixture.ufr, fixture.downExponent), trace.shadowedAt);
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
  city, traces, onSelectFixture, onSelectPolygon, selectedFixtureId = null, simulationVisible = true, activeDim = 1
}) {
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
      if (simulationVisible && trace?.groundCells.length) layers.push(groundLightLayer(f, trace, activeDim));
      lightPoles.push({
        source: [f.lon, f.lat, 0],
        target: [f.lon, f.lat, h],
        isSelected: f.id === selectedFixtureId
      });
      lightHeads.push({
        id: f.id,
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
        }
      }),
      new deck.ScatterplotLayer({
        id: "fixture-nodes",
        visible: true,
        data: city.fixtures.map((f) => ({ ...f })),
        pickable: true,
        stroked: true,
        filled: true,
        radiusScale: 1,
        radiusMinPixels: 5,
        radiusMaxPixels: 13,
        lineWidthMinPixels: 1.5,
        getPosition: (d) => [d.lon, d.lat],
        getRadius: (d) => (d.id === selectedFixtureId ? 20 : 14),
        getFillColor: (d) => {
          if (d.id === selectedFixtureId) return [244, 190, 122, 245];
          return [145, 161, 174, 230];
        },
        getLineColor: [255, 255, 255, 230],
        updateTriggers: {
          getPosition: fxTrigger,
          getRadius: selectedFixtureId,
          getFillColor: `${selectedFixtureId}|${fxTrigger}`
        },
        onClick: (info) => {
          if (info.object && onSelectFixture) {
            const liveFx = city.fixtures.find((f) => f.id === info.object.id) || info.object;
            onSelectFixture(liveFx);
          }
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
        getFillColor: [0, 113, 227, 45],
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
