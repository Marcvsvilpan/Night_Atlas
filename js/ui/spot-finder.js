import { offsetCoordinates, searchIssue } from '../model/dark-spots.js?v=95b15c103252';
import { TARGETS } from '../model/observing-model.js?v=95b15c103252';
import { bestWindow } from '../model/observing-windows.js?v=95b15c103252';
import { scanNight, utcClock } from './night-plan.js?v=95b15c103252';
import { skyline } from './horizon.js?v=95b15c103252';
import { focusMap } from './map.js?v=95b15c103252';

const get = id => document.getElementById(id);
const coordinates = point => [point.longitudeDeg, point.latitudeDeg];
const number = value => Number(value.toPrecision(3));
const radiance = point => number(point.skyWm2sr * 1e9) + ' nW m⁻² sr⁻¹';

function direction(point) {
  const bearing = Math.atan2(point.x, point.y) * 8 / Math.PI;
  const compass = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return Math.round(point.distanceM) + ' m ' + compass[(Math.round(bearing)+16)%16];
}

function comparison(point, baseline) {
  if (!baseline) return radiance(point);
  const pct = 100 * (1 - point.skyWm2sr / baseline.skyWm2sr);
  return (pct < .1 ? '<0.1' : pct > 99.9 && pct < 100 ? '>99.9' : Number(pct.toFixed(1))) + '% lower';
}

function showArea(map, site, radius, sheet) {
  if (sheet.mobile) sheet.set(1);
  const rail = get('observing-panel').getBoundingClientRect();
  const padding = sheet.mobile
    ? { left: 34, right: 76, top: 90, bottom: Math.min(innerHeight * .6, sheet.height + 38) }
    : { left: Math.ceil(rail.right) + 32, right: 80, top: 100, bottom: 155 };
  const [east, north] = offsetCoordinates(site, radius, radius);
  const [west, south] = offsetCoordinates(site, -radius, -radius);
  map.fitBounds([[west, south], [east < west ? east + 360 : east, north]], { padding, linear: true, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 360, pitch: 0 });
  get('view-atlas').classList.add('scanning-spots');
  const ring = Array.from({ length: 97 }, (_, i) => {
    const angle = i * Math.PI / 48;
    const [lon,lat] = offsetCoordinates(site, radius*Math.cos(angle), radius*Math.sin(angle));
    return [lon + 360*Math.round((site.longitudeDeg-lon)/360), lat];
  });
  const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ring } };
  map.addSource('spot-area', { type:'geojson', data });
  map.addLayer({ id:'spot-area', type:'line', source:'spot-area',
    paint:{ 'line-color':'#79b7ff', 'line-width':1.5, 'line-opacity':.8, 'line-dasharray':[4,4] } });
}

async function mapFeatures(map, buildings, signal) {
  const polygons = [], roads = [];
  if (!map) return { polygons, roads };
  // Allow the newly framed tiles to arrive, without requiring network access.
  await new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      map.off('idle', finish);
      resolve();
    };
    const timer = setTimeout(finish, 5000);
    signal.addEventListener('abort', finish);
    map.on('idle', finish);
  });
  if (signal.aborted) return { polygons, roads };
  for (const { geometry, properties } of map.querySourceFeatures('openmap', { sourceLayer:'transportation' })) {
    if (properties.brunnel === 'tunnel') continue;
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] :
      geometry.type === 'MultiLineString' ? geometry.coordinates : [];
    for (const line of lines) roads.push({ line, kind:properties.class });
  }
  for (const sourceLayer of buildings ? ['water', 'building'] : ['water']) {
    for (const { geometry, properties } of map.querySourceFeatures('openmap', { sourceLayer })) {
      const parts = geometry.type === 'Polygon' ? [geometry.coordinates] :
        geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
      const height = sourceLayer === 'building' ? Number(properties.render_height ?? properties.height) : 0;
      for (const rings of parts) {
        const base = Number(properties.render_min_height ?? 0);
        const baseM = sourceLayer === 'building' && Number.isFinite(base) && base < height ? base : 0;
        if (rings[0]?.length) polygons.push({ rings, baseM,
          heightM: Number.isFinite(height) && height > 0 ? height - baseM : 0, sourceLayer });
      }
    }
  }
  return { polygons, roads };
}

export function initSpotFinder(observing, { planner, getMap, useBuildings }) {
  const panel = get('spot-finder'), radius = get('spot-radius'), search = get('spot-search');
  const status = get('spot-status'), list = get('spot-list'), undo = get('spot-undo');
  const preview = get('spot-preview'), use = get('spot-use'), note = get('spot-note');
  let scene, site, issue, previous, active, selected;
  const markers = [];
  const windows = get('spot-windows'), compare = get('spot-compare');
  const recommendation = get('spot-recommendation'), apply = get('spot-apply');
  let nightWorker;
  const durationInput = get('night-duration');
  function resetComparison() {
    nightWorker?.terminate();
    nightWorker = null;
    apply.hidden = true;
    apply.onclick = null;
    recommendation.textContent = '';
    compare.textContent = 'Compare ' + durationInput.value + '-minute windows';
  }
  durationInput.addEventListener('change', resetComparison);

  function compareWindows(spots, baseline, polygons, select) {
    if (!spots.length) return;
    windows.hidden = false;
    resetComparison();
    compare.onclick = () => {
      if (nightWorker) return resetComparison();
      const duration = Number(durationInput.value);
      const places = spots.map((point,i) => ({ point, index:i, name:'Spot ' + (i+1) }));
      if (baseline) places.unshift({ point:site, name:'Here' });
      const tiles = polygons.filter(b => b.sourceLayer === 'building' && b.heightM > 0)
        .map((b,i) => ({ id:String(i), heightM:b.heightM, baseM:b.baseM, ring:b.rings[0], holes:b.rings.slice(1) }));
      const sites = places.map(({ point }) => {
        const candidate = { ...site, latitudeDeg:point.latitudeDeg, longitudeDeg:point.longitudeDeg };
        return { site:candidate, mapped:skyline(scene,candidate,tiles).mapped };
      });
      const finish = message => {
        nightWorker = null;
        recommendation.textContent = message;
        compare.textContent = 'Compare ' + duration + '-minute windows';
      };
      resetComparison();
      compare.textContent = 'Cancel comparison';
      recommendation.textContent = 'Checking night conditions at ' + sites.length + ' sites…';
      try {
        nightWorker = scanNight(scene, sites, results => {
          const ranked = results.map((rows,i) => ({ ...places[i], best:bestWindow(rows,duration) }))
            .filter(place => place.best).sort((a,b) => a.best.loss-b.best.loss);
          if (!ranked.length) return finish('No matching window at the sampled sites.');
          const { best, index, name, point } = ranked[0];
          if (index != null) select(index);
          finish(name + ' · ' + utcClock(best.start) + '–' + utcClock(best.end) + ' UTC · lowest mean sky and air loss among ' +
            ranked.length + ' qualifying sites.' + (baseline ? '' : ' Current site excluded.'));
          apply.textContent = 'Use ' + name.toLowerCase() + ' at ' + utcClock(best.peak.minute) + ' UTC';
          apply.hidden = false;
          apply.onclick = () => {
            const original = { site, name:get('map-place-name').textContent, minute:site.minute };
            get('observing-time').value = best.peak.minute;
            move(point, index == null ? original.name : 'Selected spot');
            previous = original;
            undo.hidden = false;
            undo.textContent = 'Undo site and time';
            status.textContent = 'Applied ' + name.toLowerCase() + ' at ' + utcClock(best.peak.minute) + ' UTC.';
          };
        },finish);
      } catch (problem) { finish(problem.message); }
    };
  }

  function stop() {
    active?.controller.abort();
    active?.worker?.terminate();
    active = null;
    search.textContent = 'Scan';
  }
  function clear() {
    stop();
    resetComparison();
    windows.hidden = true;
    compare.onclick = null;
    get('view-atlas').classList.remove('scanning-spots');
    for (const marker of markers.splice(0)) marker.remove();
    const map = getMap();
    if (map?.getLayer('spot-area')) map.removeLayer('spot-area');
    if (map?.getSource('spot-area')) map.removeSource('spot-area');
    list.replaceChildren();
    selected = null;
    preview.hidden = true;
    note.textContent = '';
    status.textContent = issue;
  }
  function display(result, scope, polygons) {
    const { spots, baseline, checked, excluded, invalid, message } = result;
    status.textContent = message || (baseline ? 'Here · ' + radiance(baseline) : result.baselineIssue || 'Current site excluded from comparison.');
    note.textContent = [checked + ' sampled', excluded + ' excluded', invalid ? invalid + ' unavailable' : '', scope]
      .filter(Boolean).join(' · ') + '. Check site access.';
    const map = getMap();
    function select(index) {
      selected = spots[index];
      const { latitudeDeg, longitudeDeg, altitudeDeg, forecast } = selected;
      get('spot-metrics').textContent = latitudeDeg.toFixed(5) + '°, ' + longitudeDeg.toFixed(5) + '° · ' +
        (baseline || selected.groundLux === null ? radiance(selected) : number(selected.groundLux) + ' lx');
      get('spot-visibility').textContent = 'Alt ' + altitudeDeg.toFixed(1) + '° · ' +
        forecast.label;
      for (const [i, row] of [...list.children].entries()) {
        row.setAttribute('aria-pressed', String(i === index));
        markers[i]?.getElement().setAttribute('aria-pressed', String(i === index));
      }
      use.textContent = 'Use spot ' + (index + 1);
      preview.hidden = false;
    }
    spots.forEach((point, index) => {
      const row = document.createElement('button');
      row.type = 'button';
      for (const value of [index + 1, direction(point), comparison(point, baseline)]) {
        const label = document.createElement('span');
        label.textContent = value;
        row.append(label);
      }
      row.onclick = () => select(index);
      list.append(row);
      if (!map) return;
      const element = document.createElement('button');
      element.className = 'spot-pin';
      element.type = 'button';
      element.textContent = index + 1;
      element.setAttribute('aria-label', 'Preview spot ' + (index+1) + ', ' + direction(point));
      element.onclick = event => {
        event.stopPropagation();
        planner.openSite();
        if (planner.sheet.mobile) planner.sheet.set(1);
        select(index);
        row.focus();
      };
      markers.push(new globalThis.maplibregl.Marker({ element }).setLngLat(coordinates(point)).addTo(map));
    });
    if (spots.length) select(0);
    compareWindows(spots,baseline,polygons,select);
    if (planner.sheet.mobile && planner.sheet.level) status.scrollIntoView({ block: 'start' });
  }

  search.onclick = async () => {
    if (active) { clear(); return; }
    observing.snapshot(); // Flush any pending target or timeline input.
    if (issue) return;
    clear();
    const run = active = { controller: new AbortController() };
    const map = getMap(), metres = Number(radius.value);
    const buildings = !scene.geometry && useBuildings();
    search.textContent = 'Cancel';
    status.textContent = 'Loading area…';
    function fail(message) {
      if (run !== active) return;
      clear();
      status.textContent = 'Search failed. ' + message;
    }
    try {
      if (map) showArea(map, site, metres, planner.sheet);
      const { polygons, roads } = await mapFeatures(map, buildings, run.controller.signal);
      if (run !== active) return;
      const scope = scene.geometry ? 'Saved geometry' : !buildings ? 'Open space' :
        polygons.some(p => p.heightM > 0) ? 'Mapped buildings' : 'No building heights loaded';
      const coverage = !map ? 'No map checks' : !map.isSourceLoaded('openmap') ? 'Partial map coverage' : '';
      status.textContent = 'Scanning…';
      const worker = run.worker = new Worker(new URL('./dark-spots-worker.js?v=95b15c103252', import.meta.url), { type:'module' });
      worker.onerror = () => fail('Could not run the search worker. Reload and retry.');
      worker.onmessage = ({ data }) => {
        if (run !== active) return;
        if (data.error) return fail(data.error);
        if (!data.result) { status.textContent = data.checked + ' checked…'; return; }
        stop();
        display(data.result, [scope, coverage].filter(Boolean).join(' · '), polygons);
      };
      worker.postMessage({ scene, site, radius: metres, polygons, roads });
    } catch (error) { fail(error.message); }
  };
  function move(point, name) {
    observing.setLocation(coordinates(point));
    get('map-place-name').textContent = name;
    focusMap(coordinates(point));
    search.focus();
  }
  use.onclick = () => {
    observing.snapshot();
    if (!selected) return;
    const original = { site, name: get('map-place-name').textContent };
    move(selected, 'Selected spot');
    previous = original;
    undo.hidden = false;
    undo.textContent = 'Undo move';
    status.textContent = 'Site moved.';
  };
  undo.onclick = () => {
    if (!previous) return;
    if (previous.minute != null) get('observing-time').value = previous.minute;
    move(previous.site, previous.name);
    previous = null;
    undo.hidden = true;
  };
  radius.onchange = clear;
  panel.addEventListener('toggle', () => { if (!panel.open) clear(); });
  window.addEventListener('pagehide', clear);
  return {
    update(nextScene, nextSite, target) {
      if (site?.latitudeDeg !== nextSite?.latitudeDeg || site?.longitudeDeg !== nextSite?.longitudeDeg || site?.date !== nextSite?.date) {
        previous = null;
        undo.hidden = true;
      }
      scene = nextScene;
      site = nextSite;
      issue = searchIssue(scene, site, target);
      clear();
      search.disabled = radius.disabled = !!issue;
      get('spot-scope').textContent = issue ? '' : 'Lamp radiance · ' + TARGETS[site.target].name;
    }
  };
}
