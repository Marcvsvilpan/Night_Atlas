// Night Atlas — Main Application Controller (v2.7 Complete Interactive Lab)
import { luxGradient } from "./lux-palette.js";
import { initStudyView } from "./study-view.js";
import { initCorridorPreview, initInspector } from "./atlas-inspector.js";
import { CITY_PRESETS } from "./presets.js";
import { previewFixture } from "./atlas-preview-physics.js";
import { summarizeGeoJson, formatNumber } from "./atlas-utils.js";
import {
  initMap,
  setBasemap,
  toggleViirsOverlay,
  moveToCity,
  setBuildingModelView,
  setQgisGeoJson,
  updateSimulationLayers,
  captureBuildingGeometry
} from "./map.js";

const state = {
  city: { ...structuredClone(CITY_PRESETS.geneva), fixtures: [] },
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

async function loadLiveMap() {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
  const styleReady = new Promise((resolve, reject) => {
    stylesheet.addEventListener("load", resolve, { once: true });
    stylesheet.addEventListener("error", reject, { once: true });
  });
  document.head.append(stylesheet);
  await Promise.all([
    styleReady,
    globalThis.maplibregl || loadMapScript("https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"),
    globalThis.deck || loadMapScript("https://unpkg.com/deck.gl@9.0.32/dist.min.js")
  ]);
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  document.getElementById("toast-msg").textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 4200);
}

const fixtureParameters = {
  watt: ["wattage", value => value + " W"],
  height: ["heightM", value => value + " m"],
  cct: ["cct", value => value + " K"],
  ufr: ["ufr", value => Math.round(value * 100) + "%"]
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
  const geometry = buildingGeometry ?? captureBuildingGeometry();
  const is3D = state.buildingModel === "3d";
  const fixtures = state.city.fixtures;
  inspector.setLamp(state.selectedFixture, state.dim);
  document.getElementById("map-place-name").textContent = state.city.name.split(" · ")[0];
  const lampSelect = document.getElementById("lamp-select");
  const fixtureIds = fixtures.map(fixture => fixture.id);
  if ([...lampSelect.options].slice(1).map(option => option.value).join() !== fixtureIds.join()) {
    lampSelect.replaceChildren(new Option("Select a fixture", ""), ...fixtureIds.map(id => new Option(id, id)));
  }
  lampSelect.value = state.selectedFixture?.id ?? "";
  const buildingTraces = fixtures.map((fixture) => previewFixture(fixture, geometry.buildings, state.dim));
  const openTraces = is3D ? null : fixtures.map((fixture, index) =>
    previewFixture(fixture, [], state.dim, { groundRadiusM: buildingTraces[index].groundRadiusM }));
  const visibleTraces = is3D ? buildingTraces.map((trace) => trace.nearbyBuildings.length ? trace : null) : openTraces;
  const hasLux = visibleTraces.some(trace => trace?.groundCells.length);
  document.getElementById("atlas-lux-key").hidden = !state.simulationOn || !hasLux;
  document.getElementById("layer-context").textContent = !state.simulationOn ? "Fixture locations only" :
    hasLux ? "Direct-light preview · amber dots mark wall hits" : "No modeled lux for this view. Place a fixture or check building context.";
  renderBuildingExperiment(geometry, buildingTraces, openTraces);
  document.getElementById("city-desc").textContent = state.city.description ?? "Map location for the exploratory sandbox.";

  const emptyEl = document.getElementById("fixture-editor-empty");
  const formEl = document.getElementById("fixture-editor-form");
  if (emptyEl && formEl) {
    if (state.selectedFixture) {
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
        if (trace) {
          const mean = formatNumber(trace.directMeanLux, 1);
          const peak = formatNumber(trace.peakGroundLux, 1);
          const escape = Math.round(trace.upwardVisibility * 100);
          fxStatsEl.textContent = `Mean ${mean} lx (Peak ${peak} lx) · Sampled upward visibility ${escape}%`;
        } else {
          fxStatsEl.textContent = "3D lighting unavailable for this fixture. See the sandbox comparison for geometry status.";
        }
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
      state._justClickedFixture = true;
      state.selectedFixture = state.city.fixtures.find((f) => f.id === fx.id) ?? null;
      updateTelemetryAndMap();
      if (state.selectedFixture) showFixtureSettings();
      showToast(`Selected ${fx.id} — edit specs or click map in Move Light mode`);
    },
    onSelectPolygon: (poly) => {
      const label = poly?.properties?.name || "QGIS Polygon";
      showToast(`Selected ${label}`);
    },
    selectedFixtureId: state.selectedFixture?.id ?? null
  });
}

async function handleCitySearch(query) {
  const dropdown = document.getElementById("search-dropdown");
  if (!query || query.trim().length < 2) {
    dropdown.classList.remove("open");
    return;
  }
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`
    );
    const items = await res.json();
    if (!items.length) {
      dropdown.innerHTML = `<div class="search-item"><div class="search-item-title">No municipalities found</div></div>`;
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
          name: `${label} · Custom Municipal Assessment`,
          country: "International",
          center: [lon, lat],
          zoom: 13.8,
          pitch: 40,
          bearing: 0,
          description: `Live geocoded municipal corridor centered on ${label} (${lat.toFixed(4)}, ${lon.toFixed(4)}).`,
          fixtures: []
        };
        state.selectedFixture = null;
        dropdown.classList.remove("open");
        const input = document.getElementById("search-input");
        input.value = label;
        input.focus({ preventScroll: true });
        moveToCity(state.city);
        updateTelemetryAndMap();
        showToast(`Map centered on: ${label}`);
      });
    });
  } catch {
    showToast("Geocoding service unavailable offline.");
  }
}

function initWorkspaceMenu() {
  const menu = document.getElementById("workspace-menu");
  const trigger = menu.querySelector("summary");
  const buttons = [...menu.querySelectorAll("[data-workspace]")];
  const site = document.getElementById("atlas-site-menu");
  const tools = document.getElementById("atlas-tools-panel");
  const popovers = [site, tools, document.getElementById("live-layers")];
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
  let mouseInside = false;
  let closeTimer;
  menu.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    mouseInside = true;
    clearTimeout(closeTimer);
    closePopovers();
    menu.open = true;
  });
  menu.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse") return;
    mouseInside = false;
    closeTimer = setTimeout(() => {
      const focused = document.activeElement;
      if (!menu.contains(focused) || focused === trigger) menu.open = false;
    }, 120);
  });
  trigger.addEventListener("click", event => {
    if (event.pointerType === "mouse" || (!event.pointerType && mouseInside && event.detail > 0)) {
      event.preventDefault();
    }
  });
  menu.addEventListener("focusout", event => {
    if (!mouseInside && !menu.contains(event.relatedTarget)) menu.open = false;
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
  document.getElementById("btn-export-bib").addEventListener("click", () => {
    const citation = `@misc{vilpan2026nightatlas,
  title = {Night Atlas: Urban Light Spill and Upward Escape},
  author = {Vilpan, Mark},
  year = {2026}
}`;
    const url = URL.createObjectURL(new Blob([citation], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "night_atlas_2026.bib";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  document.querySelector(".lux-gradient").style.backgroundImage = luxGradient;
  inspector = initInspector();
  initWorkspaceMenu();
  initStudyView();
  const footer = document.querySelector(".hud-bottom");
  new ResizeObserver(([entry]) => {
    document.getElementById("view-atlas").style.setProperty("--hud-footer-height", entry.contentRect.height + "px");
  }).observe(footer);
  let updateOfflineDim;
  let dimFrame = null;
  const dimReadout = document.getElementById("dim-val");
  document.getElementById("dim-slider").addEventListener("input", event => {
    const percent = Number(event.target.value);
    state.dim = percent / 100;
    dimReadout.value = percent + "%";
    if (dimFrame !== null) return;
    dimFrame = requestAnimationFrame(() => {
      dimFrame = null;
      if (updateOfflineDim) updateOfflineDim(state.dim);
      else if (mapInstance && !document.getElementById("map-container").inert) updateTelemetryAndMap();
    });
  });
  const presetSelect = document.getElementById("city-preset-select");
  for (const preset of Object.values(CITY_PRESETS)) {
    presetSelect.add(new Option(preset.name.replace(/ \([\d.]+ nW\)$/, ""), preset.id));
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
  const offline = new URLSearchParams(location.search).get("offline") === "1";

  function showOfflineScene() {
    mapContainer.hidden = true;
    document.getElementById("map-fallback").hidden = false;
    document.getElementById("preview-layers").hidden = false;
    mapName.textContent = "Synthetic corridor";
    mapSource.textContent = "Offline scene";
    mapContext.textContent = offline ? "Synthetic prediction · no field readings" :
      "Live map unavailable · offline scene";
    inspectorTrigger.disabled = false;
    updateOfflineDim = initCorridorPreview(inspector);
    updateOfflineDim(state.dim);
  }

  if (offline) {
    showOfflineScene();
    return;
  }

  let startupTimer;
  const ready = new Promise((_, reject) => {
    startupTimer = setTimeout(() => reject(new Error("Live map startup timed out")), 10000);
  });
  let starting = true;
  try {
    await Promise.race([ready, (async () => {
      await loadLiveMap();
      if (!starting) return;
      mapInstance = initMap("map-container", state.city);
      await new Promise(resolve => mapInstance.once("load", resolve));
    })()]);
  } catch {
    mapInstance?.remove();
    mapInstance = null;
    showOfflineScene();
    return;
  } finally {
    starting = false;
    clearTimeout(startupTimer);
  }

  mapContainer.classList.remove("map-starting");
  mapContainer.inert = false;
  inspectorTrigger.disabled = false;
  mapName.textContent = state.city.name.split(" · ")[0];
  mapSource.textContent = "Live map";
  mapContext.textContent = "Place a fixture to model illuminance.";
  document.getElementById("simulation-layer").hidden = false;
  document.getElementById("live-layers").hidden = false;
  const placeButton = document.querySelector('[data-mode="place_light"]');
  placeButton.hidden = false;
  document.querySelector(".site-search").hidden = false;
  document.getElementById("atlas-tools-panel").hidden = false;
  document.getElementById("atlas-map-controls").hidden = false;
  document.getElementById("atlas-fixture-panel").hidden = false;
  document.getElementById("live-lamp-picker").hidden = false;
  const lampSelect = document.getElementById("lamp-select");
  lampSelect.add(new Option("Select a fixture", ""));
  lampSelect.addEventListener("change", () => {
    state.selectedFixture = state.city.fixtures.find(fixture => fixture.id === lampSelect.value) ?? null;
    updateTelemetryAndMap();
    if (state.selectedFixture) {
      document.getElementById("atlas-site-menu").open = false;
      showFixtureSettings({ origin: document.querySelector("#atlas-site-menu summary"), focus: true });
    }
  });
  injectResearchTools();
  const mapSizeObserver = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && entry.contentRect.height) mapInstance.resize();
  });
  mapSizeObserver.observe(mapContainer);
  refreshBuildingGeometry();
  let buildingRefreshTimer;
  mapInstance.on("sourcedata", (event) => {
    if (event.sourceId !== "openmap" || !event.isSourceLoaded) return;
    clearTimeout(buildingRefreshTimer);
    buildingRefreshTimer = setTimeout(() => {
      if (!mapInstance.isMoving()) refreshBuildingGeometry();
    }, 150);
  });
  mapInstance.on("moveend", (event) => {
    if (event.buildingViewSwitch) return;
    clearTimeout(buildingRefreshTimer);
    refreshBuildingGeometry();
  });

  let draggingFixture = null;
  let dragRaf = null;
  mapInstance.on("mousedown", (e) => {
    if (state.interactionMode !== "navigate" && state.interactionMode !== "move_light") return;
    const hit = state.city.fixtures.find((f) => {
      const pt = mapInstance.project([f.lon, f.lat]);
      return Math.hypot(pt.x - e.point.x, pt.y - e.point.y) <= 14;
    });
    if (!hit) return;
    e.preventDefault();
    mapInstance.dragPan.disable();
    draggingFixture = hit;
    state.selectedFixture = hit;
    state._justClickedFixture = true;
    mapInstance.getCanvas().style.cursor = "grabbing";
    updateTelemetryAndMap();
  });

  mapInstance.on("mousemove", (e) => {
    if (!draggingFixture) return;
    draggingFixture.lon = Number(e.lngLat.lng.toFixed(6));
    draggingFixture.lat = Number(e.lngLat.lat.toFixed(6));
    if (!dragRaf) {
      dragRaf = requestAnimationFrame(() => {
        dragRaf = null;
        updateTelemetryAndMap();
      });
    }
  });

  mapInstance.on("mouseup", () => {
    if (!draggingFixture) return;
    if (dragRaf !== null) {
      cancelAnimationFrame(dragRaf);
      dragRaf = null;
    }
    const movedId = draggingFixture.id;
    draggingFixture = null;
    mapInstance.dragPan.enable();
    mapInstance.getCanvas().style.cursor = state.interactionMode === "navigate" ? "" : "crosshair";
    updateTelemetryAndMap();
    if (state.interactionMode === "navigate") showFixtureSettings();
    showToast(`Moved ${movedId}`);
  });

  mapInstance.on("click", (e) => {
    if (state._justClickedFixture) {
      state._justClickedFixture = false;
      if (state.interactionMode !== "place_light") return;
    }
    const { lng, lat } = e.lngLat;
    if (state.interactionMode === "place_light") {
      const baseIdx = Math.max(0, ...state.city.fixtures.map((fixture) => Number(/^FX-C(\d+)$/.exec(fixture.id)?.[1]) || 0));
      const fixture = {
        id: "FX-C" + (baseIdx + 1),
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
        showToast("Click a fixture first to select it before moving.");
        return;
      }
      state.selectedFixture.lon = Number(lng.toFixed(6));
      state.selectedFixture.lat = Number(lat.toFixed(6));
      updateTelemetryAndMap();
      setInteractionMode("navigate");
      showToast(`Moved ${state.selectedFixture.id} to ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    }
  });

  document.getElementById("city-preset-select").addEventListener("change", (e) => {
    const preset = CITY_PRESETS[e.target.value];
    if (!preset) return;
    state.city = { ...structuredClone(preset), fixtures: [] };
    state.selectedFixture = null;
    moveToCity(state.city);
    updateTelemetryAndMap();
    showToast(`Map centered on ${preset.name}`);
  });

  document.getElementById("btn-clear-lights")?.addEventListener("click", () => {
    state.city.fixtures = [];
    state.selectedFixture = null;
    updateTelemetryAndMap();
    setInteractionMode("navigate");
    showToast("Cleared all lights from map");
  });

  const setInteractionMode = (mode) => {
    state.interactionMode = mode;
    const placing = mode === "place_light";
    placeButton.textContent = placing ? "Cancel placement" : "Place light";
    mapInstance.getCanvas().style.cursor = mode === "navigate" ? "" : "crosshair";
    const instruction = document.getElementById("map-instruction");
    instruction.hidden = mode === "navigate";
    instruction.textContent = mode === "place_light" ? "Click the map to place a light" :
      mode === "move_light" ? "Click the map to move the selected light" : "";
  };

  placeButton.addEventListener("click", () => {
    if (state.interactionMode === "place_light") {
      setInteractionMode("navigate");
      return;
    }
    inspector.close({ focus: false });
    setInteractionMode("place_light");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.defaultPrevented && state.interactionMode === "place_light" &&
        !document.getElementById("view-atlas").inert) {
      event.preventDefault();
      setInteractionMode("navigate");
      placeButton.focus();
    }
  });

  let fixtureFrame = null;
  for (const [key, [property, format]] of Object.entries(fixtureParameters)) {
    const id = "fx-edit-" + key;
    document.getElementById(id).addEventListener("input", event => {
      if (!state.selectedFixture) return;
      const value = event.target.valueAsNumber;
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
    showToast(`Click anywhere on the map to relocate ${state.selectedFixture.id}`);
  });

  document.getElementById("btn-fx-delete")?.addEventListener("click", () => {
    if (!state.selectedFixture) return;
    const removedId = state.selectedFixture.id;
    state.city.fixtures = state.city.fixtures.filter((f) => f.id !== removedId);
    state.selectedFixture = null;
    updateTelemetryAndMap();
    showToast(`Deleted ${removedId}`);
  });

  document.getElementById("qgis-geojson-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const geojson = JSON.parse(await file.text());
      if (geojson.type !== "FeatureCollection" || !Array.isArray(geojson.features)) {
        throw new Error("Expected a GeoJSON FeatureCollection");
      }
      const summary = summarizeGeoJson(geojson);
      setQgisGeoJson(geojson);
      document.getElementById("btn-clear-overlay").disabled = false;
      document.getElementById("qgis-status").textContent = `${summary.featureCount} feature(s) active`;
      if (summary.centroid) {
        moveToCity({ center: summary.centroid, zoom: 14.0, pitch: 40, bearing: 0 });
      }
      updateTelemetryAndMap();
      showToast(`Loaded QGIS GeoJSON (${summary.featureCount} features)`);
    } catch {
      showToast("Invalid GeoJSON file.");
    }
  });

  document.getElementById("btn-clear-overlay").addEventListener("click", (e) => {
    setQgisGeoJson(null);
    document.getElementById("qgis-geojson-input").value = "";
    document.getElementById("qgis-status").textContent = "No overlay loaded";
    e.currentTarget.disabled = true;
    updateTelemetryAndMap();
  });

  document.querySelectorAll(".basemap-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".basemap-btn").forEach((button) => {
        const selected = button === btn;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      state.basemap = btn.dataset.basemap;
      setBasemap(state.basemap);
    });
  });

  const viirsBtn = document.getElementById("btn-viirs-toggle");
  viirsBtn.addEventListener("click", () => {
    state.viirsOn = !state.viirsOn;
    viirsBtn.classList.toggle("viirs-on", state.viirsOn);
    viirsBtn.setAttribute("aria-pressed", String(state.viirsOn));
    viirsBtn.querySelector(".toggle-state").textContent = state.viirsOn ? "On" : "Off";
    toggleViirsOverlay(state.viirsOn);
    document.getElementById("viirs-legend").hidden = !state.viirsOn;
  });

  const simulationButton = document.getElementById("simulation-layer");
  simulationButton.addEventListener("click", () => {
    state.simulationOn = !state.simulationOn;
    simulationButton.setAttribute("aria-pressed", String(state.simulationOn));
    updateTelemetryAndMap();
  });

  let searchTimer = null;
  document.getElementById("search-input").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => handleCitySearch(e.target.value), 350);
  });

});

function injectResearchTools() {
  const panel = document.createElement('details');
  panel.className = 'research-summary';
  panel.innerHTML = `
    <summary>Building shadow preview</summary>
    <p>Fast direct-light preview for the selected fixture or first placed light. Tile geometry can be incomplete. Paired Study models reflected light and upward flux.</p>
    <p class="model-status">Fixture settings and environmental parameters are assumed or user-entered. NASA imagery provides satellite context. The simulation has no measured inputs.</p>
    <div class="seg-group building-model-control" role="group" aria-label="Map and lighting model">
      <button type="button" class="seg-btn" data-building-model="2d" aria-pressed="false">2D · Open space</button>
      <button type="button" class="seg-btn active" data-building-model="3d" aria-pressed="true">3D · Buildings</button>
    </div>
    <p id="building-model-status" role="status">On map: 3D · Buildings</p>
    <p id="building-geometry-status" role="status">Geometry status: waiting for the map.</p>
    <div id="building-experiment-result" aria-live="polite"></div>
  `;
  document.getElementById('btn-clear-lights').before(panel);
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
      panel.querySelector('#building-model-status').textContent = 'On map: ' + button.textContent;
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
  const index = state.city.fixtures.indexOf(fixture);
  const built = buildingTraces[index];
  const nearby = built?.nearbyBuildings ?? [];
  if (!fixture) {
    status.textContent = 'Geometry status: place a light to check for nearby footprints.';
  } else if (nearby.length) {
    const cached = nearby.some((building) => !geometry.current.has(building));
    status.textContent = 'Geometry status: ' + nearby.length + ' nearby footprint(s) used' +
      (cached ? ', including cached geometry' : '') + '. Tile coverage can be incomplete.';
  } else if (geometry.zoomedOut) {
    status.textContent = 'Geometry status: zoom to level 13 or closer for the 3D comparison.';
  } else {
    status.textContent = geometry.ready ? 'Geometry status: no usable nearby footprints in the loaded tiles.' :
      'Geometry status: building tiles are loading or unavailable.';
  }
  if (!fixture || !target.parentElement.open) {
    target.textContent = '';
    return;
  }
  const open = openTraces?.[index] ?? previewFixture(fixture, [], state.dim, { groundRadiusM: built.groundRadiusM });
  const rows = [
    ['Mean direct ground lux', open.directMeanLux, built.directMeanLux, ' lx'],
    ['Shadowed samples', open.shadowedFraction * 100, built.shadowedFraction * 100, '%'],
    ['Sampled upward visibility', open.upwardVisibility * 100, built.upwardVisibility * 100, '%']
  ];
  const is3D = state.buildingModel === '3d';
  const onMap = ' <span class="comparison-on-map">On map</span>';
  const rowsHtml = rows.map(([name, openValue, builtValue, unit]) => {
    const change = builtValue - openValue;
    const delta = `${change >= 0 ? '+' : ''}${formatNumber(change, 2)}${unit === '%' ? ' pp' : unit}`;
    return `<tr><th scope="row">${name}</th><td>${formatNumber(openValue, 2)}${unit}</td>
      <td>${nearby.length ? formatNumber(builtValue, 2) + unit : 'Unavailable'}</td>
      <td>${nearby.length ? delta : '—'}</td></tr>`;
  }).join('');
  target.innerHTML = `
    <p><strong>${escapeHtml(fixture.id)}</strong> · same fixture, dimming, and ground grid</p>
    <div class="building-comparison-table">
      <table class="data-table">
        <thead><tr><th scope="col">Metric</th><th scope="col">2D · Open space${is3D ? '' : onMap}</th>
          <th scope="col">3D · Buildings${is3D ? onMap : ''}</th><th scope="col">3D − 2D</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <p>Shadow fraction counts sampled ground cells equally. Upward visibility is a geometric sample. Use Paired Study for reflected light and upward flux.</p>`;
}
