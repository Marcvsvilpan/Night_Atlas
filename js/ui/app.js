import { initValidation } from './validation.js';
import { icon } from './icons.js';
import { lampDragPosition } from './lamp-drag.js';
import { satelliteClass } from "../model/satellite-class.js";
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
  focusMap,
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
let inspector, planner;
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
  const { sheet } = planner;
  const panel = document.getElementById("observing-panel");
  const mapRect = mapInstance.getContainer().getBoundingClientRect();
  const left = sheet.mobile ? 26 : panel.getBoundingClientRect().right + 26;
  const right = mapRect.width - 84;
  const top = document.querySelector(".topbar").getBoundingClientRect().bottom + 28;
  const bottom = mapRect.height - 32 - (sheet.mobile ? sheet.height : 40);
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
  if (!globalThis.maplibregl) await withMapTimeout(loadMapScript('js/vendor/maplibre/maplibre-gl.js'));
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
  document.getElementById("btn-clear-lights").hidden = !fixtures.length;
  if (fixtures.length) ensureSimulationRenderer();
  inspector.setLamp(state.selectedFixture, state.dim);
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
  document.querySelector(".hud-utilities").hidden = !state.simulationOn ||
    !state.dim || !fixtures.some(f => f.enabled !== false && f.dim !== 0);
  document.getElementById("layer-context").textContent = !state.simulationOn ? "Fixture locations only" :
    hasLux ? "Ground illuminance · amber points indicate façade intersections" :
    fixtures.length ? "Check lamp settings and building heights to preview ground light." : "Place a lamp on the map to see ground light.";
  renderBuildingExperiment(geometry, buildingTraces, openTraces);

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
        const mean = formatNumber(trace.meanGroundLux, 1);
        const peak = formatNumber(trace.peakGroundLux, 1);
        const escape = Math.round(trace.upwardVisibility * 100);
        const openGround = is3D && !trace.nearbyBuildings.length ? " · No nearby building footprints; open-space calculation applies" : "";
        fxStatsEl.textContent = ![trace.meanGroundLux, trace.peakGroundLux, escape].every(Number.isFinite)
          ? "Adjust the fixture or move it to open ground to compare light levels."
          : `Mean ${mean} lx (Peak ${peak} lx) · Sampled upward visibility ${escape}%${openGround}`;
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
    onSelectFixture: (fx) => {
      if (state.interactionMode !== "navigate" || document.getElementById("observing-panel").classList.contains("placing-site")) return;
      state.selectedFixture = state.city.fixtures.find((f) => f.id === fx.id) ?? null;
      updateTelemetryAndMap();
      if (state.selectedFixture) showFixtureSettings();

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
function cancelPlaceSearch() {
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
        input.value = '';
        document.getElementById('map-place-name').textContent = label;
        document.getElementById('sky-panel-toggle').focus({ preventScroll: true });
        document.getElementById('site-step').open = false;
        document.getElementById('observer-body').scrollTop = 0;
        if (planner.sheet.mobile) planner.sheet.set(0);
        document.getElementById('city-preset-select').selectedIndex = -1;
        moveToCity(state.city);
        observing.setLocation(state.city.center);
        if (mapInstance && !document.getElementById("map-container").inert) updateTelemetryAndMap();

      });
    });
  } catch {
    if (version !== placeSearchVersion) return;
    dropdown.classList.remove('open');
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = 'Search failed. Try a site preset or enter coordinates.';
    showToast(searchStatus.textContent);
  } finally {
    clearTimeout(timeout);
    if (placeRequest === request) placeRequest = null;
  }
}

function initWorkspaces() {
  const tools = document.getElementById("atlas-tools-panel");
  const layers = document.getElementById("live-layers");
  const place = document.querySelector('[data-mode="place_light"]');
  document.querySelector(".atlas-header-controls").append(place, layers, tools);
  for (const [disclosure, name] of [[layers, 'layers'], [tools, 'tools']]) {
    disclosure.querySelector('summary').innerHTML = icon(name);
  }
  place.innerHTML = icon('plus') + '<span>Place lamp</span>';
  initValidation();
  const time = document.getElementById('time-toggle');
  time.innerHTML = icon('up');
  time.addEventListener('click', () => {
    const expanded = time.getAttribute('aria-expanded') !== 'true';
    time.setAttribute('aria-expanded', String(expanded));
    time.title = expanded ? 'Collapse timeline' : 'Expand timeline';
    time.setAttribute('aria-label', time.title);
  });
  const popovers = [tools, layers];
  function closePopovers(except) {
    for (const disclosure of popovers) {
      if (disclosure !== except) disclosure.open = false;
    }
  }
  for (const disclosure of popovers) {
    disclosure.addEventListener("toggle", () => {
      if (!disclosure.open) return;
      closePopovers(disclosure);
    });
    disclosure.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !disclosure.open) return;
      event.preventDefault();
      disclosure.open = false;
      disclosure.querySelector("summary").focus();
    });
  }
  const atlas = document.getElementById("view-atlas");
  const research = document.getElementById('view-research');
  const methods = document.getElementById('view-methods');
  const entry = document.getElementById('open-research');
  const back = document.getElementById('return-map');
  function navigate() {
    const hash = location.hash.slice(1);
    const anchor = hash && document.getElementById(hash);
    const inMethods = hash === 'methods' || (anchor && methods.contains(anchor));
    const inResearch = hash === 'research' || (anchor && research.contains(anchor));
    const inMap = !inMethods && !inResearch;
    closePopovers();
    const returning = atlas.inert;
    atlas.inert = !inMap;
    research.hidden = !inResearch;
    methods.hidden = !inMethods;
    entry.hidden = !inMap;
    back.hidden = inMap;
    if (inMap) {
      if (returning) entry.focus({ preventScroll: true });
      return;
    }
    const view = inMethods ? methods : research;
    if (anchor && view.contains(anchor)) {
      if (anchor.matches('details')) anchor.open = true;
      const focus = anchor.matches('details') ? anchor.querySelector('summary') : anchor;
      if (!focus.hasAttribute('tabindex') && !focus.matches('summary,a,button')) focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
      anchor.scrollIntoView({ block: 'start' });
    } else {
      view.scrollTop = 0;
      view.querySelector('h1').focus({ preventScroll: true });
    }
  }
  window.addEventListener('hashchange', navigate);
  queueMicrotask(navigate);
  document.addEventListener("click", event => {
    for (const disclosure of popovers) {
      if (disclosure.open && !disclosure.contains(event.target)) disclosure.open = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const welcome = document.getElementById("welcome-dialog");
  const welcomeTrigger = document.getElementById("welcome-open");
  welcomeTrigger.addEventListener("click", () => { document.getElementById("atlas-tools-panel").open = false; welcome.showModal(); });
  welcome.addEventListener("close", () => document.querySelector("#atlas-tools-panel summary").focus({ preventScroll: true }));
  document.querySelector(".lux-gradient").style.backgroundImage = luxGradient;
  initWorkspaces();
  let site, target, score;
  observing = initObservingMap((settings, direction, conditions) => {
    site = settings; target = direction; score = conditions;
    study?.updateResults();
  }, () => planner.openSite());
  planner = initProductModes(observing, () => inspector.close({ focus: false }));
  inspector = initInspector(planner.sheet, updateTelemetryAndMap);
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
  document.getElementById('lamp-list').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    state.selectedFixture = state.city.fixtures.find(lamp => lamp.id === button.dataset.lamp);
    if (!state.selectedFixture) return;
    updateTelemetryAndMap();
    showFixtureSettings({ focus: true, origin: button });
  });
  const header = document.querySelector('.topbar');
  const headerObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--hud-header-height', header.getBoundingClientRect().height + 'px');
  });
  headerObserver.observe(header);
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
  const placeButton = document.querySelector('[data-mode="place_light"]');
  const loading = document.getElementById("map-loading");
  const mapFallback = document.getElementById("map-fallback");
  const message = loading.querySelector("[role=status]");
  const searchInput = document.getElementById('search-input');
  const dropdown = document.getElementById('search-dropdown');
  const searchStatus = document.getElementById('place-search-status');
  function closeSearch() {
    cancelPlaceSearch();
    dropdown.classList.remove('open');
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = '';
  }
  for (const type of ['pointerdown', 'focusin']) {
    document.addEventListener(type, event => {
      if (!event.target.closest('.search-wrap') && dropdown.classList.contains('open')) closeSearch();
    });
  }
  // Suggest saved presets locally. Only an explicit search sends a place name.
  function suggestSites() {
    cancelPlaceSearch();
    const query = searchInput.value.trim();
    const matches = Object.values(CITY_PRESETS).filter(site =>
      site.name.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
    dropdown.replaceChildren();
    function addOption(label, action) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'search-item';
      row.textContent = label;
      row.addEventListener('click', action);
      dropdown.append(row);
    }
    if (query.length >= 2) addOption('Search for “' + query + '”', () => {
      searchInput.focus({ preventScroll: true });
      cancelPlaceSearch();
      searchStatus.textContent = 'Searching places…';
      const progress = document.createElement('div');
      progress.className = 'search-item';
      progress.textContent = 'Searching places…';
      dropdown.replaceChildren(progress);
      handleCitySearch(query, placeSearchVersion);
    });
    for (const site of matches) addOption(site.name, () => {
      presetSelect.value = site.id;
      presetSelect.dispatchEvent(new Event('change'));
      document.getElementById('sky-panel-toggle').focus({ preventScroll: true });
    });
    const open = !!dropdown.childElementCount;
    dropdown.classList.toggle('open', open);
    searchInput.setAttribute('aria-expanded', String(open));
    searchStatus.textContent = matches.length ? matches.length + ' matching presets.' : '';
  }
  searchInput.addEventListener('focus', event => {
    if (!dropdown.contains(event.relatedTarget)) suggestSites();
  });
  searchInput.addEventListener('input', suggestSites);
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && dropdown.classList.contains('open')) {
      event.preventDefault();
      dropdown.querySelector('button')?.click();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!dropdown.classList.contains('open')) suggestSites();
      dropdown.querySelector('button')?.focus();
    }
  });
  document.querySelector('.search-wrap').addEventListener('keydown', event => {
    if (event.key === 'Escape' && (dropdown.classList.contains('open') || searchStatus.textContent === 'Searching places…')) {
      event.preventDefault();
      event.stopPropagation();
      searchInput.focus();
      closeSearch();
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
    mapName.textContent = preset.name;
    document.getElementById('site-step').open = false;
    document.getElementById('observer-body').scrollTop = 0;
    if (planner.sheet.mobile) planner.sheet.set(0);
    moveToCity(state.city);
    observing.setLocation(state.city.center);
    if (mapInstance && !mapContainer.inert) updateTelemetryAndMap();
    showToast(`Observer moved to ${preset.name}`);
  });

  mapName.textContent = state.city.name;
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
    mapSizeObserver?.disconnect();
    observing.dispose();
    disposeMap();
    mapInstance = null;
    previewCache.clear();
  });
  const sourceFor = id => id === 'dark' ? 'openmap' : id;
  let mapReady = false;
  try {
    message.textContent = "Loading map…";
    mapSource.textContent = "Loading map…";
    if (navigator.onLine === false) throw new Error('Offline');
    await loadLiveMap();
    if (disposed) return;
    mapInstance = initMap("map-container", state.city, event => {
      if (event.sourceId === sourceFor(state.basemap)) {
        mapSource.textContent = 'Some map tiles failed to load. Switch layers to retry.';
      }
      else if (event.sourceId === 'openmap') document.getElementById('building-geometry-status').textContent = 'Building tiles failed to load. Zoom in or retry.';
      else showToast(event.sourceId === 'viirs' ? 'VIIRS imagery could not load here. Try a wider view.' : 'Map data failed to load. Try a different layer.');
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
    message.textContent = "Map connection failed";
    mapFallback.hidden = false;
    mapSource.textContent = "Coordinate mode";
    mapContext.textContent = "Enter coordinates under Observing site to calculate observing conditions.";
  }
  if (mapReady) message.textContent = 'Loading map tiles…';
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
      else {
        loading.hidden = true;
        mapSource.textContent = 'Switch layers to reload map tiles.';
        showToast('Map tiles are unavailable. Try another layer.');
      }
    }, 6000);
    setBasemap(id);
    if (loadedBasemaps.has(id) && mapInstance.isSourceLoaded(sourceFor(id))) markBasemapLoaded(id);
  }
  function markBasemapLoaded(id) {
    loading.hidden = true;
    loadedBasemaps.add(id);
    clearTimeout(tileTimer);
    mapSource.textContent = { dark: 'Live map', streets: 'Street map', satellite: 'Satellite map' }[id];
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
        showToast("Reload to retry the lighting preview. You can still use the map.");
      }
    })();
  };
  mapName.textContent = state.city.name;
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
    draggingFixture.moved = true;
    canvas.style.cursor = 'grabbing';
    state.selectedFixture = fixture;
    fixture.lon = Number(center[0].toFixed(6));
    fixture.lat = Number(center[1].toFixed(6));
    if (!dragRaf) dragRaf = requestAnimationFrame(() => {
      dragRaf = null;
      updateSimulationLayers({ city: state.city, traces: latestTraces,
        selectedFixtureId: fixture.id, simulationVisible: false });
    });
  });
  function endDrag(event) {
    if (!draggingFixture || (event.pointerId != null && event.pointerId !== draggingFixture.id)) return;
    const { fixture, moved } = draggingFixture;
    draggingFixture = null;
    mapInstance.dragPan.enable();
    if (!moved) return;
    cancelAnimationFrame(dragRaf);
    dragRaf = null;
    canvas.style.cursor = "";
    updateTelemetryAndMap();
    showFixtureSettings();
    showToast(`Moved ${fixture.id}`);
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
        showToast("Select a lamp before changing its position.");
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
    showToast("All lamps have been removed from the map");
  });

  function setInteractionMode(mode) {
    state.interactionMode = mode;
    const placing = mode !== 'navigate';
    placeButton.innerHTML = mode === "navigate" ? icon('plus') + '<span>Place lamp</span>' : icon('close') + '<span>Cancel</span>';
    placeButton.setAttribute("aria-pressed", String(placing));
    mapInstance.getCanvas().style.cursor = mode === "navigate" ? "" : "crosshair";
    const instruction = document.getElementById("map-instruction");
    instruction.hidden = mode === "navigate";
    instruction.textContent = mode === "place_light" ? "Select a map position for the new lamp" :
      mode === "move_light" ? "Select a new position for the selected lamp" : "";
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
  const diagnostics = document.getElementById('building-diagnostics');
  diagnostics.addEventListener('toggle', () => {
    if (diagnostics.open) updateTelemetryAndMap();
  });
}

function renderBuildingExperiment(geometry, buildingTraces, openTraces) {
  const target = document.getElementById('building-experiment-result');
  if (!target) return;
  const status = document.getElementById('building-geometry-status');
  const fixture = state.selectedFixture || state.city.fixtures[0];
  if (!fixture) {
    status.textContent = 'Place a lamp to assess nearby building geometry.';
    target.textContent = 'Place a lamp on the map to compare building effects.';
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
      'Waiting for building tiles. Zoom in to refresh the view.';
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
  const rowsHtml = rows.filter(([, a, b]) => Number.isFinite(a) && Number.isFinite(b)).map(([name, openValue, builtValue, unit]) => {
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
    ${nearby.length ? '' : '<p>No nearby buildings are loaded. Both columns use open ground.</p>'}
    <p>Shadow fraction is the proportion of the ground disk in direct shadow. Upward visibility is estimated by sampling the geometry. Reflected illuminance includes one diffuse façade reflection of downward lamp emission.</p>`;
}
