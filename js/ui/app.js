import { initPlayback } from './time-playback.js?v=95b15c103252';
import { initWorkspaces } from './workspaces.js?v=95b15c103252';
import { initPlaceSearch } from './place-search.js?v=95b15c103252';
import { icon } from './icons.js?v=95b15c103252';
import { lampDragPosition } from './lamp-drag.js?v=95b15c103252';
import { satelliteClass } from "../model/satellite-class.js?v=95b15c103252";
import { FACADE_BOUNCES } from "../model/atlas-facade-reflection.js?v=95b15c103252";
import { initSiteResults } from "./site-results.js?v=95b15c103252";
import { initProductModes } from "./product-modes.js?v=95b15c103252";
import { luxGradient } from "./lux-palette.js?v=95b15c103252";
import { initObservingMap } from "./observing-map.js?v=95b15c103252";
import { initInspector } from "./atlas-inspector.js?v=95b15c103252";
import { CITY_PRESETS } from "./presets.js?v=95b15c103252";
import { createGroundPreview } from "./ground-preview.js?v=95b15c103252";
import { summarizeGeoJson, formatNumber, mapCenter } from "../model/atlas-utils.js?v=95b15c103252";
import {
  initMap,
  focusMap,
  disposeMap,
  initLighting,
  initSimulationOverlay,
  setBasemap,
  toggleViirsOverlay,
  moveToCity,
  setBuildingModelView,
  setQgisGeoJson,
  updateSimulationLayers,
  captureBuildingGeometry
} from "./map.js?v=95b15c103252";

const state = {
  city: { ...structuredClone(CITY_PRESETS.mit), fixtures: [] },
  dim: 1,
  basemap: "dark",
  viirsOn: false,
  simulationOn: true,
  streetMode: 0,
  extraReflections: false,
  buildingModel: "3d",
  interactionMode: "navigate",
  selectedFixture: null
};

let mapInstance = null;
let buildingGeometry = null;
let inspector, planner;
let observing;
let study, lampScene;
const openSpace = [];
let latestTraces = [];
let shaderReady = false;
let ensureSimulationRenderer = () => {};
let movingLamp = false;
const preview = createGroundPreview(() => {
  if (mapInstance && !movingLamp) updateTelemetryAndMap();
});
function showFixtureSettings(options) {
  inspector.open(options);
  if (!mapInstance || !state.selectedFixture) return;
  const { lon, lat } = state.selectedFixture;
  const point = mapInstance.project([lon, lat]);
  const { sheet } = planner;
  const panel = document.getElementById("observing-panel");
  const mapRect = mapInstance.getContainer().getBoundingClientRect();
  const left = sheet.mobile ? 26 : panel.getBoundingClientRect().right + 26;
  const right = mapRect.width - 84;
  const top = document.querySelector(".topbar").getBoundingClientRect().bottom + 28;
  const bottom = (sheet.mobile ? mapRect.height - sheet.height :
    document.getElementById('time-strip').getBoundingClientRect().top - mapRect.top) - 32;
  const clamp = (value, min, max) => max < min ? (min + max) / 2 : Math.min(max, Math.max(min, value));
  const offset = [point.x - clamp(point.x, left, right), point.y - clamp(point.y, top, bottom)];
  if (offset.some(Boolean)) mapInstance.panBy(offset, { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220 });
}

function loadMapScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener("error", reject, { once: true });
    document.head.append(script);
  });
}

function withMapTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Map request timed out")), 6000);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function loadLiveMap() {
  if (!globalThis.maplibregl) await withMapTimeout(loadMapScript('js/vendor/maplibre/maplibre-gl.js?v=95b15c103252'));
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  document.getElementById("toast-msg").textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 4200);
}

const fixtureParameters = {
  dim: ["dim", value => Number((value * 100).toFixed(2)) + "%"],
  watt: ["wattage", value => Number(value.toFixed(2)) + " W"],
  height: ["heightM", value => Number(value.toFixed(2)) + " m"],
  ufr: ["ufr", value => Number((value * 100).toFixed(2)) + "%"]
};

function showFixtureParameter(id, format, value) {
  const text = format(value);
  document.getElementById(id + "-value").value = text;
  document.getElementById(id).setAttribute("aria-valuetext", text);
}

function refreshBuildingGeometry() {
  const next = captureBuildingGeometry();
  // Tile IDs are stable and never reused for different geometry.
  const previous = buildingGeometry?.buildings;
  if (previous?.length === next.buildings.length && next.buildings.every((b, i) => previous[i] === b)) {
    next.buildings = previous;
  }
  buildingGeometry = next;
  if (next.buildings !== previous && state.buildingModel === '3d' && !lampScene?.geometry) {
    observing?.refreshSkyline();
  }
  updateTelemetryAndMap();
}

function previewBuildings() {
  return state.buildingModel === "3d" ? lampScene?.geometry ?? buildingGeometry.buildings : openSpace;
}

function previewOptions() {
  return { skyModel: lampScene?.skyModel, maxBounces: state.extraReflections ? FACADE_BOUNCES : 1 };
}

function showStreetMean(trace) {
  const section = document.querySelector(".street-stats");
  section.hidden = !state.selectedFixture;
  if (section.hidden) return;
  document.getElementById("street-radius").textContent = trace
    ? Number(trace.groundRadiusM.toFixed(1)) + " m radius" : trace === null ? "Unavailable" : "Calculating…";
  for (const [name, value] of [["direct", trace?.directMeanLux], ["reflected", trace?.reflectedMeanLux], ["total", trace?.meanGroundLux]]) {
    document.getElementById("street-" + name).textContent = value == null ? "—" :
      value > 0 && value < .001 ? "<0.001" : String(Number(value.toPrecision(3)));
  }
  const multiple = document.getElementById("street-multiple");
  const extra = trace?.multiBounceMeanLux;
  multiple.hidden = !state.extraReflections;
  multiple.textContent = "From 2+ bounces · " + (extra == null ? "—" :
    extra > 0 && extra < .001 ? "<0.001" : Number(extra.toPrecision(3))) + " lx";
}

function updateTelemetryAndMap() {
  if (lampScene) {
    lampScene.fixtures = state.city.fixtures;
    lampScene.dim = state.dim;
    study?.updateResults();
  }
  buildingGeometry ??= captureBuildingGeometry();
  const geometry = buildingGeometry;
  const is3D = state.buildingModel === "3d";
  const fixtures = state.city.fixtures;
  document.getElementById("btn-clear-lights").hidden = !fixtures.length;
  if (fixtures.length) ensureSimulationRenderer();
  inspector.setLamp(state.selectedFixture, state.dim);
  const buildings = previewBuildings();
  const visibleTraces = preview.update(fixtures, buildings, state.dim, !shaderReady, previewOptions());
  latestTraces = visibleTraces;
  const pending = visibleTraces.includes(undefined);
  const hasLux = visibleTraces.some(trace => trace?.flux && (shaderReady || trace.dots.length)) || (shaderReady && pending);
  document.getElementById("wall-key").hidden = !is3D || !shaderReady;
  showStreetMean(visibleTraces[fixtures.indexOf(state.selectedFixture)]);
  document.getElementById("atlas-lux-key").hidden = !state.simulationOn || !hasLux;
  document.querySelector(".hud-utilities").hidden = !state.simulationOn ||
    !state.dim || !fixtures.some(f => f.enabled !== false && f.dim !== 0);
  document.getElementById("layer-context").textContent = pending ? "Calculating…" :
    visibleTraces.includes(null) ? "Preview unavailable" : hasLux ? "" : "No ground light";
  updateBuildingStatus(geometry, visibleTraces);

  const emptyEl = document.getElementById("fixture-editor-empty");
  const formEl = document.getElementById("fixture-editor-form");
  if (emptyEl && formEl) {
    if (state.selectedFixture) {
      document.getElementById("fx-enabled").checked = state.selectedFixture.enabled;
      emptyEl.hidden = true;
      formEl.hidden = false;
      for (const [key, [property, format]] of Object.entries(fixtureParameters)) {
        const id = "fx-edit-" + key;
        document.getElementById(id).value = state.selectedFixture[property];
        showFixtureParameter(id, format, state.selectedFixture[property]);
      }
      const fxStatsEl = document.getElementById("fx-edit-stats");
      if (fxStatsEl) {
        const trace = visibleTraces[state.city.fixtures.indexOf(state.selectedFixture)];
        const mean = formatNumber(trace?.meanGroundLux, 1);
        const peak = formatNumber(trace?.peakGroundLux, 1);
        const escape = Math.round(trace?.upwardVisibility * 100);
        const openGround = is3D && trace && !trace.nearbyBuildings.length ? " · Open ground" : "";
        fxStatsEl.textContent = trace === undefined ? "Calculating…" : !trace
          ? "Preview unavailable"
          : `Mean ${mean} lx · Peak ${peak} lx · Open sky ${escape}%${openGround}`;
      }
    } else {
      emptyEl.hidden = false;
      formEl.hidden = true;
    }
  }

  updateSimulationLayers({
    city: state.city, buildings, dim: state.dim, streetMode: state.streetMode, previewOptions: previewOptions(),
    traces: visibleTraces,
    simulationVisible: state.simulationOn,
    onSelectFixture: (fx) => {
      if (state.interactionMode !== "navigate" || document.getElementById("observing-panel").classList.contains("placing-site")) return;
      state.selectedFixture = state.city.fixtures.find((f) => f.id === fx.id) ?? null;
      updateTelemetryAndMap();
      if (state.selectedFixture) showFixtureSettings();

    },
    onSelectPolygon: (poly) => {
      const label = satelliteClass(poly?.properties)?.label ?? poly?.properties?.name ?? "QGIS Polygon";
      showToast(label);
    },
    selectedFixtureId: state.selectedFixture?.id ?? null
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  document.querySelector(".lux-gradient").style.backgroundImage = luxGradient;
  const disposeWorkspaces = initWorkspaces(() => mapInstance);
  let site, target, score;
  observing = initObservingMap((settings, direction, conditions) => {
    site = settings; target = direction; score = conditions;
    study?.updateResults();
  }, () => planner.openSite(), () => ({
    scene: lampScene, tiles: state.buildingModel === '3d' ? buildingGeometry?.buildings ?? openSpace : openSpace
  }));
  planner = initProductModes(observing, () => inspector.close({ focus: false }));
  initPlayback();
  inspector = initInspector(planner.sheet, updateTelemetryAndMap, lamp => study?.inspect(lamp));
  study = initSiteResults(observing, scene => {
    lampScene = scene;
    state.city.fixtures = scene.fixtures;
    state.dim = scene.dim;
    state.selectedFixture = null;
    inspector.close({ focus: false });
    document.getElementById('dim-slider').value = scene.dim * 100;
    document.getElementById('dim-val').value = Number((scene.dim * 100).toFixed(2)) + '%';
    document.getElementById('dim-slider').setAttribute('aria-valuetext', document.getElementById('dim-val').value);
    if (mapInstance && !document.getElementById('map-container').inert) updateTelemetryAndMap();
  }, () => ({ site, target, score }), {
    planner, getMap: () => mapInstance && !document.getElementById('map-container').inert ? mapInstance : null,
    useBuildings: () => state.buildingModel === '3d'
  });
  document.getElementById('lamp-list').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    state.selectedFixture = state.city.fixtures.find(lamp => lamp.id === button.dataset.lamp);
    if (!state.selectedFixture) return;
    updateTelemetryAndMap();
    showFixtureSettings({ focus: true, origin: button });
  });
  let dimFrame = null;
  const dimReadout = document.getElementById("dim-val");
  document.getElementById("dim-slider").addEventListener("input", event => {
    const percent = Number(event.target.value);
    state.dim = percent / 100;
    lampScene.dim = state.dim;
    dimReadout.value = Number(percent.toFixed(2)) + "%";
    event.target.setAttribute("aria-valuetext", dimReadout.value);
    if (dimFrame !== null) return;
    dimFrame = requestAnimationFrame(() => {
      dimFrame = null;
      if (mapInstance && !document.getElementById("map-container").inert) updateTelemetryAndMap();
      else study.updateResults();
    });
  });
  const mapContainer = document.getElementById("map-container");
  const mapSource = document.getElementById("map-source");
  const placeButton = document.querySelector('[data-mode="place_light"]');
  const loading = document.getElementById("map-loading");
  const mapFallback = document.getElementById("map-fallback");
  const message = loading.querySelector("[role=status]");
  const cancelPlaceSearch = initPlaceSearch({
    initialCity: state.city,
    planner,
    showToast,
    onSelect(city) {
      state.city = { ...city, fixtures: state.city.fixtures };
      state.selectedFixture = null;
      moveToCity(state.city);
      observing.setLocation(state.city.center);
      if (mapInstance && !mapContainer.inert) updateTelemetryAndMap();
    }
  });
  observing.setLocation(state.city.center);
  let disposed = false, mapSizeObserver, buildingRefreshTimer, dragRaf, fixtureFrame, tileTimer;
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    disposed = true;
    cancelPlaceSearch();
    clearTimeout(buildingRefreshTimer);
    clearTimeout(tileTimer);
    clearTimeout(showToast._t);
    for (const frame of [dimFrame, dragRaf, fixtureFrame]) cancelAnimationFrame(frame);
    disposeWorkspaces();
    mapSizeObserver?.disconnect();
    observing.dispose();
    disposeMap();
    mapInstance = null;
    preview.dispose();
  });
  const sourceFor = id => id === 'dark' ? 'openmap' : id;
  let mapReady = false;
  try {
    message.textContent = "Loading map…";
    mapSource.textContent = "Loading map…";
    await loadLiveMap();
    if (disposed) return;
    mapInstance = initMap("map-container", state.city, event => {
      if (event.sourceId === sourceFor(state.basemap)) {
        mapSource.textContent = 'Missing tiles · switch layers';
      }
      else if (event.sourceId === 'openmap') document.getElementById('building-geometry-status').textContent = 'Buildings unavailable';
      else showToast(event.sourceId === 'viirs' ? 'VIIRS unavailable · zoom out' : 'Map unavailable · switch layers');
    });
    await withMapTimeout(new Promise(resolve => mapInstance.once("style.load", resolve)));
    mapContainer.classList.remove("map-starting");
    mapContainer.inert = false;
    mapInstance.resize();
    focusMap(state.city.center, { duration: 0 });
    mapReady = true;
  } catch {
    if (disposed) return;
    disposeMap();
    mapInstance = null;
    mapContainer.classList.remove("map-starting");
    mapContainer.inert = true;
    message.textContent = "Map unavailable";
    mapFallback.hidden = false;
    mapSource.textContent = "Coordinate mode";
  }
  if (mapReady) message.textContent = 'Loading map tiles…';
  document.getElementById("map-fallback-retry").addEventListener("click", () => location.reload());
  if (!mapReady) return;

  shaderReady = initLighting();
  document.getElementById("wall-key").addEventListener("click", () => {
    const lamps = state.city.fixtures;
    const lit = f => f.enabled !== false && f.dim > 0;
    const lamp = state.selectedFixture && lit(state.selectedFixture) ? state.selectedFixture : lamps.find(lit);
    if (!lamp) return;
    const bearing = latestTraces[lamps.indexOf(lamp)]?.wallBearing ?? mapInstance.getBearing();
    const zoom = 18.6 + Math.log2(Math.cos(lamp.lat * Math.PI / 180) / .74);
    if (planner.sheet.mobile) planner.sheet.set(0);
    focusMap([lamp.lon, lamp.lat], { zoom: Math.min(mapInstance.getMaxZoom(), zoom), pitch: 54, bearing });
  });
  const streetMode = document.getElementById("street-mode");
  streetMode.disabled = !shaderReady;
  document.getElementById("extra-reflections").addEventListener("change", event => {
    state.extraReflections = event.target.checked;
    const option = streetMode.querySelector('[value="3"]');
    option.hidden = option.disabled = !state.extraReflections;
    document.getElementById("reflection-label").textContent = state.extraReflections ? "Reflected" : "1 bounce";
    if (state.streetMode === 3 && !state.extraReflections) {
      streetMode.value = "0";
      streetMode.dispatchEvent(new Event("change"));
    } else updateTelemetryAndMap();
  });
  streetMode.addEventListener("change", () => {
    state.streetMode = Number(streetMode.value);
    const midpoint = [10, 10, 1, .1][state.streetMode];
    document.getElementById("lux-mid").textContent = midpoint;
    document.getElementById("lux-max").textContent = midpoint * 10 + "+ lx";
    updateTelemetryAndMap();
  });

  const loadedBasemaps = new Set();
  function chooseBasemap(id, allowFallback = false) {
    clearTimeout(tileTimer);
    state.basemap = id;
    mapSource.textContent = 'Map tiles loading…';
    document.querySelectorAll('.basemap-btn').forEach(button => {
      const selected = button.dataset.basemap === id;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
    });
    tileTimer = setTimeout(() => {
      if (allowFallback) chooseBasemap('streets');
      else {
        loading.hidden = true;
        mapSource.textContent = 'Tiles unavailable';
        showToast('Tiles unavailable · switch layers');
      }
    }, allowFallback ? 12000 : 8000);
    setBasemap(id);
    if (loadedBasemaps.has(id) && mapInstance.isSourceLoaded(sourceFor(id))) markBasemapLoaded(id);
  }
  function markBasemapLoaded(id) {
    loading.hidden = true;
    loadedBasemaps.add(id);
    clearTimeout(tileTimer);
    mapSource.textContent = { dark: 'Dark map', streets: 'Street map', satellite: 'Satellite map' }[id];
  }
  mapInstance.on('movestart', () => loadedBasemaps.clear());
  mapInstance.on('sourcedata', event => {
    if (event.sourceId !== sourceFor(state.basemap) || event.tile?.state !== 'loaded') return;
    markBasemapLoaded(state.basemap);
  });
  chooseBasemap('dark', true);
  mapInstance.once('idle', () => {
    if (mapInstance?.getSource(sourceFor(state.basemap)) && mapInstance.areTilesLoaded() &&
        (state.basemap !== 'dark' || mapInstance.queryRenderedFeatures({ layers: ['water', 'footprints', 'streets-road'] }).length)) {
      markBasemapLoaded(state.basemap);
    }
  });
  let rendererRequested = false;
  ensureSimulationRenderer = () => {
    if (rendererRequested || disposed) return;
    rendererRequested = true;
    (async () => {
      try {
        if (!globalThis.deck) await withMapTimeout(loadMapScript("https://unpkg.com/deck.gl@9.0.32/dist.min.js"));
        if (disposed) return;
        initSimulationOverlay();
        updateTelemetryAndMap();
      } catch {
        showToast(shaderReady ? "Map overlay unavailable · select lamps in Lighting" : "Lighting preview unavailable · reload");
      }
    })();
  };
  document.getElementById("simulation-layer").hidden = false;
  observing.attachMap(mapInstance, () => setInteractionMode("navigate"));
  document.getElementById("atlas-tools-panel").hidden = false;
  document.getElementById("atlas-fixture-panel").hidden = false;
  initBuildingPreviewPanel();
  mapSizeObserver = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && entry.contentRect.height) mapInstance.resize();
  });
  mapSizeObserver.observe(mapContainer);
  function scheduleBuildingRefresh() {
    clearTimeout(buildingRefreshTimer);
    buildingRefreshTimer = setTimeout(() => {
      if (!mapInstance.isMoving()) refreshBuildingGeometry();
    }, 150);
  }
  mapInstance.on("sourcedata", event => {
    if (event.sourceId === "openmap" && event.isSourceLoaded) scheduleBuildingRefresh();
  });
  mapInstance.on("moveend", event => {
    if (!event.buildingViewSwitch) scheduleBuildingRefresh();
  });

  let draggingFixture = null;
  dragRaf = null;
  function fixtureAt(point) {
    return state.city.fixtures.find((f) => {
      const pt = mapInstance.project([f.lon, f.lat]);
      return Math.hypot(pt.x - point.x, pt.y - point.y) <= 14;
    });
  }
  const canvas = mapInstance.getCanvas();
  function pointerPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || state.interactionMode !== "navigate" ||
        document.getElementById('observing-panel').classList.contains('placing-site')) return;
    const start = pointerPoint(event);
    const fixture = fixtureAt(start);
    if (!fixture) return;
    const origin = mapInstance.project([fixture.lon, fixture.lat]);
    mapInstance.stop();
    mapInstance.dragPan.disable();
    draggingFixture = { fixture, start, origin, id: event.pointerId, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== draggingFixture?.id) return;
    const { start, origin, fixture } = draggingFixture;
    const position = lampDragPosition(start, origin, pointerPoint(event), draggingFixture.moved);
    if (!position) return;
    const { lng, lat } = mapInstance.unproject(position);
    const center = mapCenter(lng, lat);
    if (!center) return;
    movingLamp = draggingFixture.moved = true;
    canvas.style.cursor = 'grabbing';
    state.selectedFixture = fixture;
    [fixture.lon, fixture.lat] = center;
    if (!dragRaf) dragRaf = requestAnimationFrame(() => {
      dragRaf = null;
      // Recompute direct light at the pointer. Never carry the previous
      // position's indirect light or numbers along for the ride.
      const traces = latestTraces.slice();
      traces[state.city.fixtures.indexOf(fixture)] = undefined;
      showStreetMean(undefined);
      updateSimulationLayers({ city: state.city, traces, buildings: previewBuildings(),
        dim: state.dim, streetMode: state.streetMode, previewOptions: previewOptions(),
        selectedFixtureId: fixture.id, simulationVisible: state.simulationOn });
    });
  });
  function endDrag(event) {
    if (!draggingFixture || (event.pointerId != null && event.pointerId !== draggingFixture.id)) return;
    const { fixture, moved } = draggingFixture;
    draggingFixture = null;
    movingLamp = false;
    mapInstance.dragPan.enable();
    if (!moved) return;
    cancelAnimationFrame(dragRaf);
    dragRaf = null;
    canvas.style.cursor = "";
    updateTelemetryAndMap();
    showFixtureSettings();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, endDrag);
  window.addEventListener('blur', endDrag);
  mapInstance.once('remove', () => window.removeEventListener('blur', endDrag));

  mapInstance.on("click", (e) => {
    if (observing.consumeMapClick(e.lngLat)) return;
    const fixtureUnderPointer = fixtureAt(e.point);
    if (fixtureUnderPointer) {
      if (state.interactionMode === 'navigate') {
        state.selectedFixture = fixtureUnderPointer;
        updateTelemetryAndMap();
        showFixtureSettings();
      }
      return;
    }
    if (state.interactionMode === 'navigate') {
      inspector.close({ focus: false });
      if (state.selectedFixture) {
        state.selectedFixture = null;
        updateTelemetryAndMap();
      }
      if (planner.sheet.mobile) planner.sheet.set(0);
      else {
        document.getElementById('object-menu').open = false;
        document.getElementById('site-step').open = false;
      }
      return;
    }
    const center = mapCenter(e.lngLat.lng, e.lngLat.lat);
    if (!center) return;
    const [lng, lat] = center;
    if (state.interactionMode === "place_light") {
      const baseIdx = Math.max(0, ...state.city.fixtures.map((fixture) => Number(/^FX-C(\d+)$/.exec(fixture.id)?.[1]) || 0));
      const fixture = {
        id: "FX-C" + (baseIdx + 1),
        dim: 1, enabled: true,
        lon: Number(lng.toFixed(6)),
        lat: Number(lat.toFixed(6)),
        wattage: 120,
        efficacyLmW: 130,
        heightM: 10,
        cct: 4000,
        ufr: 0.14
      };
      state.city.fixtures.push(fixture);
      state.selectedFixture = fixture;
      setInteractionMode("navigate");
      updateTelemetryAndMap();
      showFixtureSettings();
    } else if (state.interactionMode === "move_light") {
      if (!state.selectedFixture) {
        showToast("Select a lamp");
        return;
      }
      state.selectedFixture.lon = Number(lng.toFixed(6));
      state.selectedFixture.lat = Number(lat.toFixed(6));
      updateTelemetryAndMap();
      setInteractionMode("navigate");
      showFixtureSettings();
    }
  });

  document.getElementById("btn-clear-lights")?.addEventListener("click", () => {
    state.city.fixtures = [];
    state.selectedFixture = null;
    updateTelemetryAndMap();
    setInteractionMode("navigate");
  });

  function setInteractionMode(mode) {
    state.interactionMode = mode;
    const placing = mode !== 'navigate';
    placeButton.innerHTML = mode === "navigate" ? icon('plus') + '<span>Place lamp</span>' : icon('close') + '<span>Cancel</span>';
    placeButton.setAttribute("aria-pressed", String(placing));
    mapInstance.getCanvas().style.cursor = mode === "navigate" ? "" : "crosshair";
    const instruction = document.getElementById("map-instruction");
    instruction.hidden = mode === "navigate";
    instruction.textContent = mode === "place_light" ? "Choose location" :
      mode === "move_light" ? "Choose new location" : "";
  }

  placeButton.addEventListener("click", () => {
    observing.cancelPlacement();
    if (planner.sheet.mobile) planner.sheet.set(0);
    if (state.interactionMode !== "navigate") {
      setInteractionMode("navigate");
      return;
    }
    inspector.close({ focus: false });
    setInteractionMode("place_light");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.defaultPrevented && state.interactionMode !== "navigate" &&
        !document.getElementById("view-atlas").inert) {
      event.preventDefault();
      setInteractionMode("navigate");
      placeButton.focus();
    }
  });

  document.getElementById("fx-enabled").addEventListener("change", event => {
    if (!state.selectedFixture) return;
    state.selectedFixture.enabled = event.target.checked;
    updateTelemetryAndMap();
  });
  fixtureFrame = null;
  for (const [key, [property, format]] of Object.entries(fixtureParameters)) {
    const id = "fx-edit-" + key;
    document.getElementById(id).addEventListener("input", event => {
      if (!state.selectedFixture) return;
      const value = event.target.valueAsNumber;
      if (!Number.isFinite(value)) return;
      state.selectedFixture[property] = value;
      showFixtureParameter(id, format, value);
      if (fixtureFrame !== null) return;
      fixtureFrame = requestAnimationFrame(() => {
        fixtureFrame = null;
        updateTelemetryAndMap();
      });
    });
  }

  document.getElementById("btn-fx-move")?.addEventListener("click", () => {
    if (!state.selectedFixture) return;
    setInteractionMode("move_light");
    inspector.close();
    if (planner.sheet.mobile) planner.sheet.set(0);
  });

  document.getElementById("btn-fx-delete")?.addEventListener("click", () => {
    if (!state.selectedFixture) return;
    const removedId = state.selectedFixture.id;
    state.city.fixtures = state.city.fixtures.filter((f) => f.id !== removedId);
    state.selectedFixture = null;
    updateTelemetryAndMap();
  });

  let overlayVersion = 0;
  document.getElementById("qgis-geojson-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const version = ++overlayVersion;
    e.target.value = "";
    try {
      const geojson = JSON.parse(await file.text());
      if (version !== overlayVersion) return;
      if (geojson.type !== "FeatureCollection" || !Array.isArray(geojson.features)) {
        throw new Error("Expected a GeoJSON FeatureCollection");
      }
      const summary = summarizeGeoJson(geojson);
      setQgisGeoJson(geojson);
      ensureSimulationRenderer();
      document.getElementById("btn-clear-overlay").disabled = false;
      document.getElementById("qgis-status").textContent = summary.featureCount === 1 ? "1 feature" : `${summary.featureCount} features`;
      if (summary.centroid) {
        moveToCity({ center: summary.centroid, zoom: 14.0, pitch: 40, bearing: 0 });
      }
      updateTelemetryAndMap();
    } catch {
      if (version === overlayVersion) showToast("Invalid GeoJSON file.");
    }
  });

  document.getElementById("btn-clear-overlay").addEventListener("click", (e) => {
    overlayVersion++;
    setQgisGeoJson(null);
    document.getElementById("qgis-geojson-input").value = "";
    document.getElementById("qgis-status").textContent = "";
    e.currentTarget.disabled = true;
    updateTelemetryAndMap();
  });

  document.querySelectorAll(".basemap-btn").forEach((btn) => {
    btn.addEventListener('click', () => chooseBasemap(btn.dataset.basemap));
  });

  const viirsBtn = document.getElementById("btn-viirs-toggle");
  viirsBtn.addEventListener("click", () => {
    state.viirsOn = !state.viirsOn;
    viirsBtn.classList.toggle("viirs-on", state.viirsOn);
    viirsBtn.setAttribute("aria-pressed", String(state.viirsOn));
    viirsBtn.querySelector(".toggle-state").textContent = state.viirsOn ? "On" : "Off";
    toggleViirsOverlay(state.viirsOn);

  });

  const simulationButton = document.getElementById("simulation-layer");
  simulationButton.addEventListener("click", () => {
    state.simulationOn = !state.simulationOn;
    simulationButton.setAttribute("aria-pressed", String(state.simulationOn));
    updateTelemetryAndMap();
  });

  placeButton.hidden = false;
  refreshBuildingGeometry();



});

function initBuildingPreviewPanel() {
  const panel = document.getElementById('building-preview-panel');
  const modeButtons = panel.querySelectorAll('[data-building-model]');
  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      if (state.buildingModel === button.dataset.buildingModel) return;
      buildingGeometry ??= captureBuildingGeometry();
      state.buildingModel = button.dataset.buildingModel;
      for (const option of modeButtons) {
        const selected = option === button;
        option.classList.toggle('active', selected);
        option.setAttribute('aria-pressed', String(selected));
      }
      panel.querySelector('#building-model-status').textContent = 'Displayed model: ' + button.textContent;
      setBuildingModelView(state.buildingModel === '3d');
      updateTelemetryAndMap();
    });
  }
}

function updateBuildingStatus(geometry, buildingTraces) {
  const status = document.getElementById('building-geometry-status');
  const fixture = state.selectedFixture || state.city.fixtures[0];
  if (!fixture) {
    status.textContent = '';
    return;
  }
  const index = state.city.fixtures.indexOf(fixture);
  if (state.buildingModel !== '3d' || !buildingTraces[index]) {
    status.textContent = '';
    return;
  }
  const nearby = buildingTraces[index].nearbyBuildings;
  if (nearby.length) {
    const cached = !lampScene?.geometry && nearby.some(building => !geometry.current.has(building.id));
    status.textContent = (nearby.length === 1 ? '1 building' : nearby.length + ' buildings') +
      (lampScene?.geometry ? ' · saved' : (cached ? ' · cached' : ' · map tiles'));
  } else if (geometry.zoomedOut) {
    status.textContent = 'Zoom 13+ required';
  } else {
    status.textContent = geometry.ready ? 'No buildings loaded' :
      'Loading buildings…';
  }
}
