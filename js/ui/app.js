import { satelliteClass, satelliteClasses } from "../model/satellite-class.js";
import { initSiteResults } from "./site-results.js";
import { initProductModes } from "./product-modes.js";
// Night Atlas — Atlas workspace controller: fixture state, map events, and preview telemetry.
import { luxGradient } from "./lux-palette.js";
import { initObservingMap } from "./observing-map.js";
import { initInspector } from "./atlas-inspector.js";
import { CITY_PRESETS } from "./presets.js";
import { previewFixture } from "../model/atlas-preview-physics.js";
import { summarizeGeoJson, formatNumber, mapCenter } from "../model/atlas-utils.js";
import {
  initMap,
  disposeMap,
  initSimulationOverlay,
  setBasemap,
  toggleViirsOverlay,
  moveToCity,
  setBuildingModelView,
  setQgisGeoJson,
  updateSimulationLayers,
  captureBuildingGeometry
} from "./map.js";

const state = {
  city: { ...structuredClone(CITY_PRESETS.mit), fixtures: [] },
  dim: 1,
  basemap: "dark",
  viirsOn: false,
  simulationOn: true,
  buildingModel: "3d",
  interactionMode: "navigate",
  selectedFixture: null
};

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

let mapInstance = null;
let buildingGeometry = null;
let inspector;
let observing;
let study, lampScene;
const previewCache = new Map();
let previewGeometryKey;
let latestTraces = [];
let ensureSimulationRenderer = () => {};
function cachedPreview(fixture, buildings, options = {}) {
  const key = JSON.stringify([fixture, state.dim, options]);
  const slot = fixture.id + (Array.isArray(buildings) && !buildings.length ? ':open' : ':built');
  const cached = previewCache.get(slot);
  if (cached?.key === key) return cached.trace;
  const trace = previewFixture(fixture, buildings, state.dim, options);
  previewCache.set(slot, { key, trace });
  return trace;
}
function showFixtureSettings(options) {
  inspector.open(options);
  if (!mapInstance || !state.selectedFixture) return;
  const { lon, lat } = state.selectedFixture;
  const point = mapInstance.project([lon, lat]);
  const dock = document.getElementById("lamp-inspector");
  const footer = document.querySelector(".hud-bottom");
  const mapRect = mapInstance.getContainer().getBoundingClientRect();
  const mobile = matchMedia("(max-width: 760px)").matches;
  const margin = 24;
  const left = margin;
  const right = mobile ? mapRect.width - margin : dock.offsetLeft - margin;
  const top = document.querySelector(".topbar").getBoundingClientRect().bottom + margin;
  const footerTop = footer.getBoundingClientRect().top;
  const bottom = mobile ? footerTop - dock.offsetHeight - margin - 8 : footerTop - margin;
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
  if (!globalThis.maplibregl) await withMapTimeout(loadMapScript('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js'));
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
  buildingGeometry = captureBuildingGeometry();
  updateTelemetryAndMap();
}

function updateTelemetryAndMap() {
  if (lampScene) {
    lampScene.fixtures = state.city.fixtures;
    lampScene.dim = state.dim;
    study?.updateResults();
  }
  const geometry = buildingGeometry ?? captureBuildingGeometry();
  const is3D = state.buildingModel === "3d";
  const fixtures = state.city.fixtures;
  if (fixtures.length) ensureSimulationRenderer();
  inspector.setLamp(state.selectedFixture, state.dim);
  document.getElementById("map-place-name").textContent = state.city.name.split(" · ")[0];
  const previewBuildings = lampScene?.geometry ?? geometry.buildings;
  const geometryKey = JSON.stringify(previewBuildings);
  if (geometryKey !== previewGeometryKey) {
    previewCache.clear();
    previewGeometryKey = geometryKey;
  }
  for (const slot of previewCache.keys()) {
    if (!fixtures.some(fixture => slot === fixture.id + ':open' || slot === fixture.id + ':built')) previewCache.delete(slot);
  }
  const buildingTraces = fixtures.map(fixture => cachedPreview(fixture, previewBuildings));
  const openTraces = is3D ? null : fixtures.map((fixture, index) =>
    cachedPreview(fixture, [], { groundRadiusM: buildingTraces[index].groundRadiusM }));
  // With no footprints nearby the 3D trace equals the open-space trace, so it stays visible.
  // The geometry status line reports whether tiles were loaded.
  const visibleTraces = is3D ? buildingTraces : openTraces;
  latestTraces = visibleTraces;
  const hasLux = visibleTraces.some(trace => trace?.groundCells.length);
  document.getElementById("atlas-lux-key").hidden = !state.simulationOn || !hasLux;
  document.getElementById("layer-context").textContent = !state.simulationOn ? "Fixture locations only" :
    hasLux ? "Ground illuminance · amber points indicate façade intersections" : "Ground illuminance is unavailable in this view. Place a lamp or check the building geometry.";
  renderBuildingExperiment(geometry, buildingTraces, openTraces);

  const emptyEl = document.getElementById("fixture-editor-empty");
  const formEl = document.getElementById("fixture-editor-form");
  if (emptyEl && formEl) {
    if (state.selectedFixture) {
      document.getElementById("fx-enabled").checked = state.selectedFixture.enabled;
      emptyEl.hidden = true;
      formEl.hidden = false;
      document.getElementById("fx-edit-title").textContent =
        `${state.selectedFixture.id} (${state.selectedFixture.lat.toFixed(4)}, ${state.selectedFixture.lon.toFixed(4)})`;
      for (const [key, [property, format]] of Object.entries(fixtureParameters)) {
        const id = "fx-edit-" + key;
        document.getElementById(id).value = state.selectedFixture[property];
        showFixtureParameter(id, format, state.selectedFixture[property]);
      }
      const fxStatsEl = document.getElementById("fx-edit-stats");
      if (fxStatsEl) {
        const trace = visibleTraces[state.city.fixtures.indexOf(state.selectedFixture)];
        const mean = formatNumber(trace.meanGroundLux, 1);
        const peak = formatNumber(trace.peakGroundLux, 1);
        const escape = Math.round(trace.upwardVisibility * 100);
        const openGround = is3D && !trace.nearbyBuildings.length ? " · No nearby building footprints; open-space calculation applies" : "";
        fxStatsEl.textContent = `Mean ${mean} lx (Peak ${peak} lx) · Sampled upward visibility ${escape}%${openGround}`;
      }
    } else {
      emptyEl.hidden = false;
      formEl.hidden = true;
    }
  }

  updateSimulationLayers({
    city: state.city,
    traces: visibleTraces,
    simulationVisible: state.simulationOn,
    activeDim: state.dim,
    onSelectFixture: (fx) => {
      state.selectedFixture = state.city.fixtures.find((f) => f.id === fx.id) ?? null;
      updateTelemetryAndMap();
      if (state.selectedFixture) showFixtureSettings();
      showToast(`Selected ${fx.id} — edit its parameters or select Move on map`);
    },
    onSelectPolygon: (poly) => {
      const label = satelliteClass(poly?.properties)?.label ?? poly?.properties?.name ?? "QGIS Polygon";
      showToast(`Selected ${label}`);
    },
    selectedFixtureId: state.selectedFixture?.id ?? null
  });
}

let placeSearchVersion = 0;
let placeRequest;
let searchTimer;
function cancelPlaceSearch() {
  clearTimeout(searchTimer);
  placeRequest?.abort();
  placeSearchVersion++;
}
async function handleCitySearch(query, version) {
  const dropdown = document.getElementById("search-dropdown");
  const searchInput = document.getElementById("search-input");
  const searchStatus = document.getElementById("place-search-status");
  if (!query || query.trim().length < 2) {
    dropdown.classList.remove("open");
    return;
  }
  const request = new AbortController();
  placeRequest = request;
  const timeout = setTimeout(() => request.abort(), 6000);
  try {
    if (navigator.onLine === false) throw new Error('Offline');
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`, { signal: request.signal }
    );
    if (!res.ok) throw new Error('Place search failed');
    const rows = await res.json();
    if (!Array.isArray(rows)) throw new Error('Invalid place response');
    const coordinate = value => typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
    const items = rows.filter(row => typeof row?.display_name === 'string' && row.display_name.trim())
      .map(row => ({ display_name: row.display_name, lon: coordinate(row.lon), lat: coordinate(row.lat) }))
      .filter(row => Math.abs(row.lon) <= 180 && Math.abs(row.lat) <= 90).slice(0, 5);
    if (version !== placeSearchVersion) return;
    searchStatus.textContent = items.length ? items.length + ' places found.' : 'No matching locations. Search for another city.';
    searchInput.setAttribute('aria-expanded', 'true');
    if (!items.length) {
      dropdown.innerHTML = `<div class="search-item"><div class="search-item-title">No places found</div></div>`;
      dropdown.classList.add("open");
      return;
    }
    dropdown.innerHTML = items
      .map(
        (it) => `
      <button type="button" class="search-item" data-lon="${it.lon}" data-lat="${it.lat}" data-name="${escapeHtml(it.display_name.split(",")[0])}">
        <span class="search-item-title">${escapeHtml(it.display_name.split(",")[0])}</span>
        <span class="search-item-sub">${escapeHtml(it.display_name)}</span>
      </button>`
      )
      .join("");
    dropdown.classList.add("open");

    dropdown.querySelectorAll(".search-item[data-lon]").forEach((el) => {
      el.addEventListener("click", () => {
        const lon = parseFloat(el.dataset.lon);
        const lat = parseFloat(el.dataset.lat);
        const label = el.dataset.name;
        state.city = {
          id: "custom",
          name: label,
          country: "International",
          center: mapCenter(lon, lat),
          zoom: 13.8,
          pitch: 40,
          bearing: 0,
          fixtures: state.city.fixtures
        };
        state.selectedFixture = null;
        dropdown.classList.remove("open");
        searchInput.setAttribute('aria-expanded', 'false');
        searchStatus.textContent = 'Observer moved to ' + label + '.';
        const input = document.getElementById("search-input");
        input.value = label;
        document.getElementById('map-place-name').textContent = label;
        input.focus({ preventScroll: true });
        document.getElementById('city-preset-select').selectedIndex = -1;
        moveToCity(state.city);
        observing.setLocation(state.city.center);
        if (mapInstance && !document.getElementById("map-container").inert) updateTelemetryAndMap();
        showToast(`Observer moved to: ${label}`);
      });
    });
  } catch {
    if (version !== placeSearchVersion) return;
    dropdown.classList.remove('open');
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = 'Location search is unavailable. Repeat the search, select a site preset or enter coordinates.';
  } finally {
    clearTimeout(timeout);
    if (placeRequest === request) placeRequest = null;
  }
}

function initWorkspaceMenu() {
  const menu = document.getElementById("workspace-menu");
  const trigger = menu.querySelector("summary");
  const buttons = [...menu.querySelectorAll("[data-workspace]")];
  const tools = document.getElementById("atlas-tools-panel");
  const popovers = [tools, document.getElementById("live-layers")];
  function closePopovers(except) {
    for (const disclosure of popovers) {
      if (disclosure !== except) disclosure.open = false;
    }
  }
  for (const disclosure of popovers) {
    disclosure.addEventListener("toggle", () => {
      if (!disclosure.open) return;
      menu.open = false;
      closePopovers(disclosure);
      if (disclosure === tools || matchMedia("(max-width: 760px)").matches) {
        inspector.close({ focus: false });
      }
    });
    disclosure.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !disclosure.open) return;
      event.preventDefault();
      disclosure.open = false;
      disclosure.querySelector("summary").focus();
    });
  }
  const atlas = document.getElementById("view-atlas");
  menu.addEventListener("toggle", () => {
    if (menu.open) closePopovers();
  });
  buttons.forEach(button => button.addEventListener("click", () => {
    const destination = button.dataset.workspace;
    const inAtlas = destination === "atlas";
    closePopovers();
    menu.open = false;
    atlas.inert = !inAtlas;
    for (const choice of buttons) {
      if (choice === button) choice.setAttribute("aria-current", "page");
      else choice.removeAttribute("aria-current");
      const name = choice.dataset.workspace;
      if (name !== "atlas") document.getElementById("view-" + name).hidden = name !== destination;
    }
    const focusTarget = inAtlas ? trigger : document.querySelector("#view-" + destination + " h1");
    focusTarget.focus({ preventScroll: true });
  }));
  document.addEventListener("click", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
    for (const disclosure of popovers) {
      if (disclosure.open && !disclosure.contains(event.target)) disclosure.open = false;
    }
  });
  menu.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    trigger.focus();
  });
  document.getElementById("btn-print-paper").addEventListener("click", () => window.print());

}

document.addEventListener("DOMContentLoaded", async () => {
  const welcome = document.getElementById("welcome-dialog");
  const welcomeTrigger = document.getElementById("welcome-open");
  let welcomeReturnFocus;
  welcomeTrigger.addEventListener("click", () => {
    welcomeReturnFocus = document.querySelector('#workspace-menu > summary');
    document.getElementById('workspace-menu').open = false;
    welcome.showModal();
  });
  welcome.addEventListener("close", () => (welcomeReturnFocus ?? document.getElementById("sky-panel-toggle")).focus({ preventScroll: true }));
  welcome.showModal();
  document.querySelector(".lux-gradient").style.backgroundImage = luxGradient;
  inspector = initInspector();
  initWorkspaceMenu();
  let site, target, score, openStudy;
  observing = initObservingMap((settings, direction, conditions) => {
    site = settings; target = direction; score = conditions;
    study?.updateResults();
  }, () => openStudy());
  openStudy = initProductModes(observing);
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
  }, () => ({ site, target, score }));
  const header = document.querySelector('.topbar');
  const headerObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--hud-header-height', header.getBoundingClientRect().height + 'px');
  });
  headerObserver.observe(header);
  const footer = document.querySelector(".hud-bottom");
  const footerObserver = new ResizeObserver(([entry]) => {
    document.getElementById("view-atlas").style.setProperty("--hud-footer-height", entry.contentRect.height + "px");
  });
  footerObserver.observe(footer);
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
  const presetSelect = document.getElementById("city-preset-select");
  for (const [label, presets] of [
    ["Starting location", [CITY_PRESETS.mit]],
    ["Study locations · Moscow", Object.values(CITY_PRESETS).filter(preset => preset.id !== "mit")]
  ]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const preset of presets) group.append(new Option(preset.name, preset.id));
    presetSelect.append(group);
  }
  presetSelect.value = state.city.id;
  document.getElementById("toast-close").addEventListener("click", () => {
    document.getElementById("toast").classList.remove("show");
  });


  const mapContainer = document.getElementById("map-container");
  const mapContext = document.getElementById("layer-context");
  const mapName = document.getElementById("map-place-name");
  const mapSource = document.getElementById("map-source");
  const inspectorTrigger = document.getElementById("inspector-toggle");
  const placeButton = document.querySelector('[data-mode="place_light"]');
  const loading = document.getElementById("map-loading");
  const mapFallback = document.getElementById("map-fallback");
  const message = loading.querySelector("[role=status]");
  const searchInput = document.getElementById('search-input');
  const dropdown = document.getElementById('search-dropdown');
  const searchStatus = document.getElementById('place-search-status');
  searchInput.addEventListener('input', event => {
    cancelPlaceSearch();
    const version = placeSearchVersion;
    const query = event.target.value.trim();
    dropdown.replaceChildren();
    dropdown.classList.remove('open');
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = query.length >= 2 ? 'Searching places…' : '';
    // Network requests are debounced; input feedback is immediate.
    if (query.length >= 2) searchTimer = setTimeout(() => handleCitySearch(query, version), 350);
  });
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      dropdown.querySelector('button')?.focus();
    }
  });
  document.querySelector('.search-wrap').addEventListener('keydown', event => {
    if (event.key === 'Escape' && (dropdown.classList.contains('open') || searchStatus.textContent === 'Searching places…')) {
      event.preventDefault();
      event.stopPropagation();
      cancelPlaceSearch();
      dropdown.classList.remove('open');
      searchInput.setAttribute('aria-expanded', 'false');
      searchStatus.textContent = '';
      searchInput.focus();
    }
    if (event.target === searchInput) return;
    const buttons = [...dropdown.querySelectorAll('button')];
    const index = buttons.indexOf(event.target);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      (event.key === 'ArrowDown' ? buttons[Math.min(index + 1, buttons.length - 1)] : buttons[index - 1] ?? searchInput)?.focus();
    }
  });
  document.getElementById("city-preset-select").addEventListener("change", (e) => {
    const preset = CITY_PRESETS[e.target.value];
    if (!preset) return;
    cancelPlaceSearch();
    dropdown.replaceChildren();
    dropdown.classList.remove('open');
    searchInput.value = '';
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = '';
    state.city = { ...structuredClone(preset), fixtures: state.city.fixtures };
    state.selectedFixture = null;
    mapName.textContent = preset.name.split(' · ')[0];
    moveToCity(state.city);
    observing.setLocation(state.city.center);
    if (mapInstance && !mapContainer.inert) updateTelemetryAndMap();
    showToast(`Observer moved to ${preset.name}`);
  });

  mapName.textContent = state.city.name.split(" · ")[0];
  observing.setLocation(state.city.center);
  document.querySelector('.site-search').hidden = false;
  let disposed = false, mapSizeObserver, buildingRefreshTimer, dragRaf, fixtureFrame, tileTimer;
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    disposed = true;
    cancelPlaceSearch();
    clearTimeout(buildingRefreshTimer);
    clearTimeout(tileTimer);
    clearTimeout(showToast._t);
    for (const frame of [dimFrame, dragRaf, fixtureFrame]) cancelAnimationFrame(frame);
    headerObserver.disconnect();
    footerObserver.disconnect();
    mapSizeObserver?.disconnect();
    observing.dispose();
    disposeMap();
    mapInstance = null;
    previewCache.clear();
  });
  let mapReady = false;
  try {
    message.textContent = "Loading map…";
    mapSource.textContent = "Loading map…";
    if (navigator.onLine === false) throw new Error('Offline');
    await loadLiveMap();
    if (disposed) return;
    mapInstance = initMap("map-container", state.city, event => {
      if (event.sourceId === state.basemap) {
        mapSource.textContent = 'Some map tiles are unavailable. Choose a layer to retry.';
      }
      else if (event.sourceId === 'openmap') document.getElementById('building-geometry-status').textContent = 'Building tiles unavailable.';
      else showToast(event.sourceId === 'viirs' ? 'VIIRS imagery unavailable for this view.' : 'Map data unavailable for this view.');
    });
    await withMapTimeout(new Promise(resolve => mapInstance.once("style.load", resolve)));
    mapContainer.classList.remove("map-starting");
    mapContainer.inert = false;
    mapInstance.resize();
    mapReady = true;
  } catch {
    if (disposed) return;
    disposeMap();
    mapInstance = null;
    mapContainer.classList.remove("map-starting");
    mapContainer.inert = true;
    message.textContent = "Interactive map unavailable";
    mapFallback.hidden = false;
    mapSource.textContent = "Map unavailable";
    mapContext.textContent = "Enter coordinates under Targets to calculate observing conditions.";
  }
  loading.hidden = mapReady;
  document.getElementById("map-fallback-retry").addEventListener("click", () => location.reload());
  if (!mapReady) return;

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
      else mapSource.textContent = 'Map tiles unavailable. Choose another layer to retry.';
    }, 6000);
    setBasemap(id);
    if (loadedBasemaps.has(id) && mapInstance.isSourceLoaded(id)) markBasemapLoaded(id);
  }
  function markBasemapLoaded(id) {
    loadedBasemaps.add(id);
    clearTimeout(tileTimer);
    mapSource.textContent = { dark: 'Live map', streets: 'Street map', satellite: 'Satellite map' }[id];
  }
  mapInstance.on('movestart', () => loadedBasemaps.clear());
  mapInstance.on('sourcedata', event => {
    if (event.sourceId !== state.basemap || event.tile?.state !== 'loaded') return;
    markBasemapLoaded(event.sourceId);
  });
  chooseBasemap('dark', true);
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
        showToast("Lighting renderer unavailable. Reload to retry; the map remains usable.");
      }
    })();
  };
  inspectorTrigger.disabled = false;
  mapName.textContent = state.city.name.split(" · ")[0];
  mapContext.textContent = "Place a lamp to calculate ground illuminance.";
  document.getElementById("simulation-layer").hidden = false;
  document.getElementById("live-layers").hidden = false;
  observing.attachMap(mapInstance, () => setInteractionMode("navigate"));
  document.querySelector(".site-search").hidden = false;
  document.getElementById("atlas-tools-panel").hidden = false;
  document.getElementById("atlas-map-controls").hidden = false;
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
  mapInstance.on("mousedown", (e) => {
    if (state.interactionMode !== "navigate" && state.interactionMode !== "move_light") return;
    const hit = fixtureAt(e.point);
    if (!hit) return;
    e.preventDefault();
    mapInstance.dragPan.disable();
    draggingFixture = hit;
    state.selectedFixture = hit;
    mapInstance.getCanvas().style.cursor = "grabbing";
    updateTelemetryAndMap();
  });

  mapInstance.on("mousemove", (e) => {
    if (!draggingFixture) return;
    const center = mapCenter(e.lngLat.lng, e.lngLat.lat);
    if (!center) return;
    draggingFixture.lon = Number(center[0].toFixed(6));
    draggingFixture.lat = Number(center[1].toFixed(6));
    if (!dragRaf) {
      dragRaf = requestAnimationFrame(() => {
        dragRaf = null;
        // Hide stale illumination while moving; recompute on release.
        updateSimulationLayers({ city: state.city, traces: latestTraces,
          selectedFixtureId: state.selectedFixture?.id, simulationVisible: false });
      });
    }
  });

  function endDrag() {
    if (!draggingFixture) return;
    if (dragRaf !== null) {
      cancelAnimationFrame(dragRaf);
      dragRaf = null;
    }
    const movedId = draggingFixture.id;
    draggingFixture = null;
    if (!mapInstance) return;
    mapInstance.dragPan.enable();
    mapInstance.getCanvas().style.cursor = state.interactionMode === "navigate" ? "" : "crosshair";
    updateTelemetryAndMap();
    if (state.interactionMode === "navigate") showFixtureSettings();
    showToast(`Moved ${movedId}`);
  }
  mapInstance.on("mouseup", endDrag);
  mapInstance.once("remove", () => {
    window.removeEventListener("mouseup", endDrag);
    window.removeEventListener("blur", endDrag);
  });
  window.addEventListener("mouseup", endDrag);
  window.addEventListener("blur", endDrag);

  mapInstance.on("click", (e) => {
    if (observing.consumeMapClick(e.lngLat)) return;
    if (fixtureAt(e.point)) return;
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
      showToast("Placed " + fixture.id);
    } else if (state.interactionMode === "move_light") {
      if (!state.selectedFixture) {
        showToast("Select a lamp before changing its position.");
        return;
      }
      state.selectedFixture.lon = Number(lng.toFixed(6));
      state.selectedFixture.lat = Number(lat.toFixed(6));
      updateTelemetryAndMap();
      setInteractionMode("navigate");
      showToast(`Moved ${state.selectedFixture.id} to ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    }
  });

  document.getElementById("btn-clear-lights")?.addEventListener("click", () => {
    state.city.fixtures = [];
    state.selectedFixture = null;
    updateTelemetryAndMap();
    setInteractionMode("navigate");
    showToast("All lamps have been removed from the map");
  });

  function setInteractionMode(mode) {
    state.interactionMode = mode;
    const placing = mode === "place_light";
    placeButton.textContent = placing ? "Cancel placement" : "Place lamp";
    mapInstance.getCanvas().style.cursor = mode === "navigate" ? "" : "crosshair";
    const instruction = document.getElementById("map-instruction");
    instruction.hidden = mode === "navigate";
    instruction.textContent = mode === "place_light" ? "Select a map position for the new lamp" :
      mode === "move_light" ? "Select a new position for the selected lamp" : "";
  }

  placeButton.addEventListener("click", () => {
    observing.cancelPlacement();
    if (state.interactionMode === "place_light") {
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
    showToast(`Select a map position for ${state.selectedFixture.id}`);
  });

  document.getElementById("btn-fx-delete")?.addEventListener("click", () => {
    if (!state.selectedFixture) return;
    const removedId = state.selectedFixture.id;
    state.city.fixtures = state.city.fixtures.filter((f) => f.id !== removedId);
    state.selectedFixture = null;
    updateTelemetryAndMap();
    showToast(`Deleted ${removedId}`);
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
      document.getElementById("qgis-status").textContent = `${summary.featureCount} feature(s) active`;
      if (summary.centroid) {
        moveToCity({ center: summary.centroid, zoom: 14.0, pitch: 40, bearing: 0 });
      }
      updateTelemetryAndMap();
      showToast(`Loaded QGIS GeoJSON (${summary.featureCount} features)`);
    } catch {
      if (version === overlayVersion) showToast("Invalid GeoJSON file.");
    }
  });

  document.getElementById("btn-clear-overlay").addEventListener("click", (e) => {
    overlayVersion++;
    setQgisGeoJson(null);
    document.getElementById("qgis-geojson-input").value = "";
    document.getElementById("qgis-status").textContent = "No overlay loaded";
    e.currentTarget.disabled = true;
    updateTelemetryAndMap();
  });

  document.querySelectorAll(".basemap-btn").forEach((btn) => {
    btn.addEventListener('click', () => chooseBasemap(btn.dataset.basemap));
  });

  const legend = document.getElementById("viirs-legend");
  for (const entry of satelliteClasses) {
    const line = document.createElement("span");
    line.style.borderLeft = "0.7em solid rgb(" + entry.color.slice(0, 3).join(",") + ")";
    line.textContent = entry.label + "  " + entry.range;
    legend.append(line);
  }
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
  panel.addEventListener('toggle', () => {
    if (panel.open) updateTelemetryAndMap();
  });
}

function renderBuildingExperiment(geometry, buildingTraces, openTraces) {
  const target = document.getElementById('building-experiment-result');
  if (!target) return;
  const status = document.getElementById('building-geometry-status');
  const fixture = state.selectedFixture || state.city.fixtures[0];
  if (!fixture) {
    status.textContent = 'Place a lamp to assess nearby building geometry.';
    target.textContent = '';
    return;
  }
  const index = state.city.fixtures.indexOf(fixture);
  const built = buildingTraces[index];
  const nearby = built.nearbyBuildings;
  if (nearby.length) {
    const cached = !lampScene?.geometry && nearby.some(building => !geometry.current.has(building.id));
    status.textContent = 'Building geometry: ' + nearby.length + ' nearby building footprints included' +
      (lampScene?.geometry ? ' from the saved scene.' : (cached ? ', including cached geometry' : '') + '. Map-tile coverage may be incomplete.');
  } else if (geometry.zoomedOut) {
    status.textContent = 'Zoom to level 13 or closer to compare buildings.';
  } else {
    status.textContent = geometry.ready ? 'No usable nearby buildings in the loaded tiles.' :
      'Building geometry: building tiles are loading or unavailable.';
  }
  if (!target.parentElement.open) {
    target.textContent = '';
    return;
  }
  const open = openTraces?.[index] ?? cachedPreview(fixture, [], { groundRadiusM: built.groundRadiusM });
  const rows = [
    ['Mean direct ground illuminance', open.directMeanLux, built.directMeanLux, ' lx'],
    ['Mean façade-reflected ground illuminance', open.reflectedMeanLux, built.reflectedMeanLux, ' lx'],
    ['Direct shadow area', open.shadowedFraction * 100, built.shadowedFraction * 100, '%'],
    ['Sampled upward visibility', open.upwardVisibility * 100, built.upwardVisibility * 100, '%']
  ];
  const is3D = state.buildingModel === '3d';
  const onMap = ' <span class="comparison-on-map">On map</span>';
  const rowsHtml = rows.map(([name, openValue, builtValue, unit]) => {
    const change = builtValue - openValue;
    const delta = `${change >= 0 ? '+' : ''}${formatNumber(change, 2)}${unit === '%' ? ' pp' : unit}`;
    return `<tr><th scope="row">${name}</th><td>${formatNumber(openValue, 2)}${unit}</td>
      <td>${formatNumber(builtValue, 2)}${unit}</td><td>${delta}</td></tr>`;
  }).join('');
  target.innerHTML = `
    <p><strong>${escapeHtml(fixture.id)}</strong> · identical lamp, dimming and ground grid in both calculations</p>
    <div class="building-comparison-table">
      <table class="data-table">
        <thead><tr><th scope="col">Metric</th><th scope="col">2D · Open space${is3D ? '' : onMap}</th>
          <th scope="col">3D · Buildings${is3D ? onMap : ''}</th><th scope="col">3D − 2D</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    ${nearby.length ? '' : '<p>No nearby building geometry is loaded; both columns therefore use the open-ground calculation.</p>'}
    <p>Shadow fraction is the proportion of the ground disk in direct shadow. Upward visibility is estimated by sampling the geometry. Reflected illuminance includes one diffuse façade reflection of downward lamp emission.</p>`;
}
