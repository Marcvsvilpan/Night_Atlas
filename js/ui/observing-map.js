import { icon } from './icons.js';
import { focusMap } from './map.js';
import { initSkyCharts } from './sky-charts.js';
import { mapCenter } from '../model/atlas-utils.js';
import { forecastVisibility } from '../model/research-visual-limit.js';
import { initTelescopeCalculator } from './telescope-calculator.js';
import { TARGETS, observingGeometry, planningDiagnostics } from '../model/observing-model.js';
import { initTargetPicker, targetMagnitudeLabel } from './target-picker.js';

export function initObservingMap(onChange, openStudy) {
  const panel = document.createElement('aside'); panel.id = 'observing-panel'; panel.setAttribute('aria-labelledby', 'observing-title');
  panel.innerHTML = `<header class="observing-heading">
      <button class="sheet-handle" type="button" aria-label="Resize planner"></button>
      <h2 id="observing-title">${icon('moon')}Night Atlas</h2>
      <button id="sky-panel-toggle" type="button" aria-label="Collapse planner" title="Collapse planner" aria-controls="observer-body" aria-expanded="true">${icon('up')}</button>
      <div class="search-wrap">
        ${icon('search')}
        <input id="search-input" aria-controls="search-dropdown" aria-expanded="false" aria-describedby="place-search-status" class="search-input" type="search" placeholder="Find a place" aria-label="Find a place" autocomplete="off" />
        <p id="place-search-status" role="status" class="visually-hidden"></p>
        <div id="search-dropdown" class="search-dropdown"></div>
      </div>
    </header>
    <div id="observer-body">
      <details id="site-step"><summary aria-label="Observing site">
          <span class="site-icon">${icon('pin')}</span>
          <span class="site-info"><strong id="map-place-name">Observing site</strong><span id="site-summary"></span></span>${icon('right')}
        </summary>
        <div class="site-navigation">
          <span id="map-source" class="observer-caption">Loading map…</span>
          <div class="site-search" hidden>
            <div>
              <label class="dock-section-label" for="city-preset-select">Site presets</label>
              <select id="city-preset-select" class="city-select"></select>
            </div>
          </div>
          <p class="observer-caption">Choose a preset or enter coordinates.</p>
        </div>
        <p id="observer-location"></p>
        <button id="observer-place" class="btn" disabled title="Map placement becomes available when the live map loads">Select on map</button><form id="observer-form"><div class="observer-fields"><label>Latitude °N<input id="observer-lat" aria-describedby="observer-error" type="number" min="-85" max="85" step="any" required></label><label>Longitude °E<input id="observer-lon" aria-describedby="observer-error" type="number" min="-180" max="180" step="any" required></label></div></form></details>
      <div id="site-results"></div>
      <details id="astronomy">
        <summary>Astronomy</summary>
      <details id="object-menu" class="object-menu">
        <summary class="btn"><span class="visually-hidden">Choose target · </span><span id="selected-object-name">Polaris</span></summary>
        <div class="object-menu-body"><label for="observing-target">Select object</label><select id="observing-target"></select></div>
      </details>
      <figure class="sky-figure">
        <svg id="observing-sky" viewBox="-125 -121 250 242" role="img" aria-label="Sky above the site, north up, east left. The amber ring marks the target above the horizon. Select Messier points here or use the target catalogue." aria-describedby="selected-object-name observing-status forecast-position"></svg>
        <figcaption id="observing-status"></figcaption>
      </figure>
      <div id="visibility-estimate" role="status">
        <dl id="forecast-position" hidden>
          <div><dt>Altitude</dt><dd id="forecast-altitude"></dd></div>
          <div><dt>Azimuth</dt><dd id="forecast-azimuth"></dd></div>
          <div><dt>Moon sep.</dt><dd id="forecast-separation"></dd></div>
        </dl>
        <strong id="forecast-heading"></strong>
        <p id="visibility-reason"></p>
      </div>
      <label class="instrument-choice" for="visual-instrument">Observing instrument<select id="visual-instrument"><option value="eye">Naked eye</option><option value="binoculars">Binoculars · 10×50</option><option value="telescope">Telescope</option></select></label>
      <details><summary>Atmosphere</summary><label for="observing-atmosphere">Atmospheric optical depth τ<output id="observing-atmosphere-value" for="observing-atmosphere">0.05</output><input id="observing-atmosphere" type="range" min="0" max="0.3" step="any" value="0.05" aria-describedby="atmosphere-help" /></label><p id="atmosphere-help" class="observer-caption">Optical depth at 555 nm ranges from 0 to 0.30. Higher values dim starlight more.</p></details>
      <details><summary>Forecast details</summary><p class="observer-caption">This clear-sky estimate uses approximate twilight and moonlight corrections. Passing the brightness test does not guarantee detection, especially for extended objects. Only buildings in the saved scene affect the sightline.</p><p id="visual-limit" role="status"></p><ul id="visual-list" aria-label="Observing targets" aria-live="polite"></ul></details>
      <p id="observer-error" role="alert"></p>
      <details id="geometry-details"><summary>Sky coordinates</summary>
        <p class="observer-caption">Look north with east on the left. The amber ring marks your target above the horizon. Small dots show Messier positions. The two inner circles mark 30° and 60° altitude. The dashed map arrow shows horizontal bearing, measured clockwise from true north.</p>
        <dl id="observing-metrics"></dl>
      </details>
      <details><summary>Planning criteria</summary><p id="planning-summary" role="status"></p><ul id="planning-conditions"></ul></details>
      </details></div>`;
  document.querySelector('.atlas-workspace').append(panel);
  const get = id => document.getElementById(id);
  panel.append(get('lamp-inspector'));
  get('object-menu').before(get('time-strip'));
  get('inspector-close').innerHTML = icon('close');
  const targetPicker = initTargetPicker(panel);
  get('observing-date').value = new Date().toISOString().slice(0, 10);
  const telescopeCalculator = initTelescopeCalculator(get('observer-body'), () => draw());
  get('visual-instrument').parentElement.after(get('telescope-parameters'));
  function showForecast(state, heading, reason, position) {
    get('visibility-estimate').dataset.state = state;
    get('forecast-heading').textContent = heading;
    get('visibility-reason').textContent = reason;
    get('forecast-position').hidden = !position;
    if (position) {
      get('forecast-altitude').textContent = position.altitudeDeg.toFixed(1) + '°';
      get('forecast-azimuth').textContent = position.azimuthDeg.toFixed(1) + '°';
      get('forecast-separation').textContent = position.moonSeparationDeg.toFixed(1) + '°';
    }
  }
  let visualInstrument = 'eye';
  get('visual-instrument').addEventListener('change', () => {
    visualInstrument = get('visual-instrument').value;
    get('telescope-parameters').open = visualInstrument === 'telescope';
    draw();
  });
  let visualCalibration = null;
  let regionalBackground = null;
  let site = null;
  let map, marker, bearing, placing = false, beforePlace, geometry;
  // Project a short horizontal step toward the target so tilt and rotation
  // affect the on-screen bearing. Its display length has no distance scale.
  function updateBearing() {
    if (!map || !bearing) return;
    const target = geometry?.target;
    bearing.hidden = !target || target.altitudeDeg <= 0 || target.altitudeDeg >= 89.99;
    if (bearing.hidden) {
      bearing.parentElement.classList.remove('bearing-south');
      return;
    }
    const origin = marker.getLngLat();
    const angle = target.azimuthDeg * Math.PI / 180;
    const start = map.project(origin);
    const end = map.project([origin.lng + .0001 * Math.sin(angle) / Math.cos(origin.lat * Math.PI / 180),
      origin.lat + .0001 * Math.cos(angle)]);
    const rotation = Math.atan2(end.x - start.x, start.y - end.y);
    bearing.style.setProperty('--direction', rotation + 'rad');
    bearing.parentElement.classList.toggle('bearing-south', Math.cos(rotation) < -.8);
    bearing.firstElementChild.textContent = Number(target.azimuthDeg.toFixed(1)) + '°';
  }
  const charts = initSkyCharts(get('observing-sky'), get('observing-timeline'));
  // Credits can wrap when the basemap, overlays or viewport change.
  const credits = new ResizeObserver(([entry]) => {
    get('view-atlas').style.setProperty('--attribution-height', Math.ceil(entry.contentRect.height) + 'px');
  });
  get('observing-sky').addEventListener('click', event => {
    const id = charts.pointAt(event);
    if (!id) return;
    get('observing-target').value = id;
    draw();
  });
  function cancelPlacement() { panel.classList.remove('placing-site'); placing = false; get('observer-place').textContent = 'Select on map'; get('observer-place').setAttribute('aria-pressed','false'); if(map) map.getCanvas().style.cursor = ''; }
  let drawFrame;
  function snapshot() {
    if (!site) return null;
    return { ...site, target: get('observing-target').value, date: get('observing-date').value,
      telescope: telescopeCalculator.snapshot(),
      ...(visualInstrument === undefined ? {} : { visualInstrument }),
      visualCalibration,
      regionalBackground,
      minute: +get('observing-time').value, opticalDepth: +get('observing-atmosphere').value };
  }
  function draw() {
    const depth = +get('observing-atmosphere').value;
    get('observing-atmosphere-value').value = String(Number(depth.toFixed(2)));
    get('observing-atmosphere').setAttribute('aria-valuetext', 'τ ' + Number(depth.toFixed(2)));
    const targetId = get('observing-target').value;
    get('selected-object-name').textContent = TARGETS[targetId].name;
    get('time-target').textContent = TARGETS[targetId].name;
    const base = Date.parse(get('observing-date').value + 'T12:00:00Z');
    const minute = +get('observing-time').value;
    const date = new Date(base + minute * 60000);
    const validDate = get('observing-date').validity.valid && Number.isFinite(date.getTime());
    const iso = validDate ? date.toISOString() : '';
    const clock = validDate ? iso.slice(11,16) + ' UTC' : 'Set date';
    get('observing-clock').textContent = clock;
    get('observing-clock').dataset.day = validDate && minute >= 720 ? '+1 day' : '';
    get('observing-time').parentElement.style.setProperty('--cursor', (minute / 14.4) + '%');
    get('observing-time').setAttribute('aria-valuetext', validDate ? iso.slice(0,10) + ' ' + clock : clock);
    targetPicker.sync(validDate ? date.toISOString() : undefined);
    get('observer-error').textContent = '';
    get('observing-date').setAttribute('aria-invalid', String(!get('observing-date').validity.valid));
    if (marker && map && site) marker.setLngLat([site.longitudeDeg, site.latitudeDeg]);
    if (!site) {
      geometry = null;
      get('observer-location').textContent = 'No observing site selected.';
      get('visual-limit').textContent = 'Select an observing site to calculate target geometry.';
      showForecast('pending', 'Choose your site', 'Enter coordinates or select a location on the map.');
      onChange(null, null, null);
      return;
    }
    try {
      if (!validDate) throw new Error('Select a valid observing date between 1900 and 2100.');
      geometry = observingGeometry(site, iso, TARGETS[targetId]);
      charts.draw({ base, minute, position: geometry, site, targetId });
      const t = geometry.target;
      get('site-summary').textContent = Math.abs(site.latitudeDeg).toFixed(2) + (site.latitudeDeg < 0 ? '° S' : '° N') +
        '  ' + Math.abs(site.longitudeDeg).toFixed(2) + (site.longitudeDeg < 0 ? '° W' : '° E');
      get('observer-location').textContent = Math.abs(site.latitudeDeg).toFixed(4) + '° ' + (site.latitudeDeg < 0 ? 'S' : 'N') + ', ' + Math.abs(site.longitudeDeg).toFixed(4) + '° ' + (site.longitudeDeg < 0 ? 'W' : 'E') + ' · observer';
      get('observing-status').textContent = geometry.sun.altitudeDeg >= 0 ? 'Daylight' : geometry.sun.altitudeDeg > -18 ? 'Twilight' : geometry.moon.altitudeDeg >= 0 ? 'Night · Moon above horizon' : 'Moonless night';
      if (get('geometry-details').open) {
        const metrics = [['Target altitude', t.altitudeDeg.toFixed(1) + '°'], ['Azimuth from true north', t.azimuthDeg.toFixed(0) + '°'], ['Airmass', t.airmass ? t.airmass.toFixed(2) + '×' : 'Below horizon'], ['Target transmission', t.altitudeDeg >= 10 ? Math.round(100 * Math.exp(-depth * t.airmass)) + '%' : 'Below model limit'], ['Moon separation', t.moonSeparationDeg.toFixed(0) + '°'], ['Lunar illuminated fraction', Math.round(100 * geometry.moonIlluminatedFraction) + '%']];
        get('observing-metrics').replaceChildren(...metrics.map(([label,value]) => {const d=document.createElement('div');const dt=document.createElement('dt'), dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;d.append(dt,dd);return d;}));
      }
    } catch (error) {
      geometry = null;
      showForecast('pending', 'Check observing inputs', error.message);
      charts.clear();
      for (const id of ['visual-list', 'visual-limit', 'observing-status', 'observing-metrics']) get(id).replaceChildren();
    }
    updateBearing();
    onChange(snapshot(), geometry?.target, geometry && planningDiagnostics(geometry, snapshot().opticalDepth));
  }
  get('geometry-details').addEventListener('toggle', () => { if (get('geometry-details').open) draw(); });
  function applySiteCoordinates() {
    const fields = [get('observer-lat'), get('observer-lon')];
    fields.forEach(input => input.setAttribute('aria-invalid', String(!input.validity.valid)));
    if (!get('observer-form').checkValidity()) {
      get('site-summary').textContent = 'Using previous site';
      get('observer-error').textContent = 'The forecast still uses the previous site. Enter latitude from −85° to 85° and longitude from −180° to 180°.';
      get('observer-form').reportValidity();
      return;
    }
    cancelPlacement();
    site = { elevationM: 0, ...site, latitudeDeg: +get('observer-lat').value, longitudeDeg: +get('observer-lon').value };
    draw();
    get('map-place-name').textContent = 'Custom site';
    if (map) focusMap([site.longitudeDeg, site.latitudeDeg]);
  }
  get('observer-form').addEventListener('submit', event => {
    event.preventDefault();
    applySiteCoordinates();
  });
  for (const id of ['observer-lat', 'observer-lon']) {
    get(id).addEventListener('change', applySiteCoordinates);
  }
  for (const id of ['observing-target', 'observing-date', 'observing-time', 'observing-atmosphere']) {
    get(id).addEventListener('input', () => {
      if (drawFrame) cancelAnimationFrame(drawFrame);
      drawFrame = requestAnimationFrame(() => { drawFrame = null; draw(); });
    });
  }
  get('observing-target').addEventListener('change', () => {
    get('object-menu').open = false;
    get('object-menu').querySelector('summary').focus();
  });
  get('object-menu').addEventListener('keydown', event => {
    if (event.key === 'Escape' && get('object-menu').open) {
      event.preventDefault();
      event.stopPropagation();
      get('object-menu').open = false;
      get('object-menu').querySelector('summary').focus();
    }
  });
  get('observer-place').addEventListener('click', () => {
    if (placing) return cancelPlacement();
    beforePlace?.();
    placing = true;
    get('observer-place').textContent = 'Cancel site placement';
    get('observer-place').setAttribute('aria-pressed', 'true');
    map.getCanvas().style.cursor = 'crosshair';
    panel.classList.add('placing-site');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && placing) {
      event.preventDefault();
      cancelPlacement();
      get('observer-place').focus({ preventScroll: true });
    }
  });
  draw();
  return {
    updateVisibility(site, selected) {
      if (!geometry) return;
      const forecast = forecastVisibility({ geometry, observing: site, lampResult: selected, target: TARGETS[site.target] });
      const state = forecast.visible === null ? 'pending' : forecast.visible ? 'visible' : 'too-faint';
      const heading = { pending: 'Position only', visible: 'Within the modeled limit', 'too-faint': 'Outside observing limits' }[state];
      showForecast(state, heading, selected.obstruction?.reason || forecast.reason, geometry.target);
      get('visual-limit').textContent = Number.isFinite(selected.skyWm2sr)
        ? 'Modeled lamp luminance · ' + Number((683e6 * selected.skyWm2sr).toPrecision(3)) + ' µcd/m²'
        : selected.reason || '';
      const object = TARGETS[site.target];
      const position = geometry;
      const result = selected;
      {
        const altitudeDeg = position.target.altitudeDeg;
        const status = altitudeDeg <= 0 || result.obstruction?.status === 'below_horizon' ? 'Below horizon'
          : result.obstruction?.status === 'building_blocked' ? 'Blocked by building'
          : !Number.isFinite(altitudeDeg) || altitudeDeg > 90 ? 'Check target coordinates'
          : altitudeDeg < 10 ? 'Below model limit'
          : result.obstruction?.status === 'unobstructed' ? 'Clear modeled sightline' : 'Check scene geometry';
        const row = document.createElement('li');
        const title = document.createElement('strong'), detail = document.createElement('span');
        title.textContent = object.name;
        detail.textContent = targetMagnitudeLabel(site.target, geometry.timestamp) + ' · ' + altitudeDeg.toFixed(1) + '° altitude' + (status === 'Below model limit' ? ' · Above the horizon but below the 10° model limit' : '');
        const sightline = document.createElement('span');
        sightline.textContent = status;
        row.append(title, detail, sightline);
        for (const diagnostic of planningDiagnostics(position, site.opticalDepth).conditions) {
          const check = document.createElement('span');
          check.className = 'planning-check';
          check.dataset.state = diagnostic.passed === null ? 'unavailable' : diagnostic.passed ? 'met' : 'not-met';
          const label = diagnostic.passed === null ? 'Below 10°' : diagnostic.passed ? 'Met' : 'Not met';
          check.textContent = label + ' · ' + diagnostic.label + ' · ' + diagnostic.value;
          row.append(check);
        }
        get('visual-list').replaceChildren(row);
      }
    },
    attachMap(instance, callback) {
      map = instance;
      const attribution = map.getContainer().querySelector('.maplibregl-ctrl-bottom-right');
      if (attribution) credits.observe(attribution);
      beforePlace = callback;
      get('observer-place').disabled = false;
      get('observer-place').removeAttribute('title');
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'observer-marker';
      pin.setAttribute('aria-label', 'Observing site · open site controls');
      pin.setAttribute('aria-controls', 'observer-body');
      pin.title = 'Observing site';
      pin.addEventListener('click', event => {
        event.stopPropagation();
        openStudy();
        get('site-step').open = true;
        get('observer-place').focus();
      });
      const anchor = document.createElement('div');
      anchor.className = 'observer-marker-anchor';
      const label = document.createElement('span');
      label.className = 'site-tag';
      label.textContent = 'Observer';
      bearing = document.createElement('span');
      bearing.className = 'target-bearing';
      bearing.setAttribute('aria-hidden', 'true');
      bearing.append(document.createElement('span'));
      anchor.append(bearing, pin, label);
      marker = new globalThis.maplibregl.Marker({ element: anchor, anchor: 'center' });
      if (!site) {
        const center = map.getCenter();
        site = { latitudeDeg: center.lat, longitudeDeg: center.lng, elevationM: 0 };
        get('observer-lat').value = site.latitudeDeg;
        get('observer-lon').value = site.longitudeDeg;
      }
      draw();
      marker.addTo(map);
      map.getContainer().addEventListener('recenter', () => {
        if (site) focusMap([site.longitudeDeg, site.latitudeDeg], { zoom: Math.max(map.getZoom(), 15) });
      });
      map.on('move', updateBearing);
      updateBearing();
    },
    dispose() {
      credits.disconnect();
      get('view-atlas').style.removeProperty('--attribution-height');
      if (drawFrame != null) cancelAnimationFrame(drawFrame);
      map?.off('move', updateBearing);
      marker?.remove();
      map = marker = null;
    },
    setLocation([longitudeDeg, latitudeDeg]) {
      const center = mapCenter(longitudeDeg, latitudeDeg);
      if (!center) return;
      get('observer-lon').value = center[0];
      get('observer-lat').value = center[1];
      site = { elevationM: 0, ...site, latitudeDeg: +get('observer-lat').value, longitudeDeg: +get('observer-lon').value };
      cancelPlacement();
      draw();
    },
    consumeMapClick(lngLat) {
      if (!placing) return false;
      this.setLocation([lngLat.lng, lngLat.lat]);
      get('map-place-name').textContent = 'Custom site';
      if (placing) return true;
      openStudy();
      get('site-step').open = true;
      get('observer-place').focus();
      return true;
    },
    cancelPlacement,
    snapshot() {
      if (drawFrame) { cancelAnimationFrame(drawFrame); drawFrame = null; draw(); }
      return snapshot();
    },
    restore(saved) {
      site = { latitudeDeg: saved.latitudeDeg, longitudeDeg: saved.longitudeDeg, elevationM: saved.elevationM, z_ground: saved.z_ground ?? 0, h_observer: saved.h_observer ?? 0 };
      get('observer-lat').value = site.latitudeDeg;
      get('observer-lon').value = site.longitudeDeg;
      for (const [key, id] of Object.entries({ target: 'target', date: 'date', minute: 'time', opticalDepth: 'atmosphere' })) {
        get('observing-' + id).value = saved[key];
      }
      telescopeCalculator.restore(saved.telescope);
      visualInstrument = saved.visualInstrument ?? 'eye';
      get('visual-instrument').value = visualInstrument;
      get('telescope-parameters').open = visualInstrument === 'telescope';
      regionalBackground = saved.regionalBackground ?? null;
      visualCalibration = saved.visualCalibration ?? null;
      cancelPlacement(); draw();
      get('map-place-name').textContent = 'Imported site';
      if (map) focusMap([site.longitudeDeg, site.latitudeDeg]);
    }
  };
}
