import { icon } from './icons.js?v=95b15c103252';
import { focusMap } from './map.js?v=95b15c103252';
import { initSkyCharts } from './sky-charts.js?v=95b15c103252';
import { mapCenter } from '../model/atlas-utils.js?v=95b15c103252';
import { forecastVisibility } from '../model/research-visual-limit.js?v=95b15c103252';
import { initTelescopeCalculator } from './telescope-calculator.js?v=95b15c103252';
import { TARGETS, observingGeometry, planningDiagnostics } from '../model/observing-model.js?v=95b15c103252';
import { initTargetPicker } from './target-picker.js?v=95b15c103252';
import { showStellarCalculation } from './calculation.js?v=95b15c103252';
import { LM_PER_W_555, transmission } from '../model/planner-physics.js?v=95b15c103252';

export function initObservingMap(onChange, openStudy, skyContext) {
  const panel = document.createElement('aside'); panel.id = 'observing-panel'; panel.setAttribute('aria-labelledby', 'observing-title');
  panel.innerHTML = `<header class="observing-heading">
      <button class="sheet-handle" type="button" aria-label="Resize planner"></button>
      <h2 id="observing-title">${icon('atlas')}Night Atlas</h2>
      <button id="sky-panel-toggle" type="button" aria-label="Collapse planner" title="Collapse planner" aria-controls="observer-body" aria-expanded="true">${icon('up')}</button>
      <div class="search-wrap">
        <input id="search-input" aria-controls="search-dropdown" aria-expanded="false" aria-describedby="place-search-status" class="search-input" type="search" placeholder="Search places" aria-label="Find a place" autocomplete="off" />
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
              <label class="dock-section-label" for="city-preset-select">Presets</label>
              <select id="city-preset-select" class="city-select"></select>
            </div>
          </div>
        </div>
        <button id="observer-place" class="btn" disabled title="Map placement becomes available when the live map loads">Set on map</button><form id="observer-form"><div class="observer-fields"><label>Latitude °N<input id="observer-lat" aria-describedby="observer-error" type="number" min="-85" max="85" step="any" required></label><label>Longitude °E<input id="observer-lon" aria-describedby="observer-error" type="number" min="-180" max="180" step="any" required></label></div></form></details>
      <div id="site-results"></div>
      <details id="astronomy">
        <summary>${icon('stars')}Astronomy <span id="sky-target"></span></summary>
      <details id="object-menu" class="object-menu">
        <summary class="btn"><span class="visually-hidden">Choose target · </span><span id="selected-object-name">Polaris</span></summary>
        <div class="object-menu-body"><label for="observing-target">Select object</label><select id="observing-target"></select></div>
      </details>
      <div id="planet-fields" hidden>
        <div class="observer-fields">
          <label>Mag<input id="planet-magnitude" name="magnitude" type="number" step="any" aria-label="Apparent magnitude"></label>
          <label>RA (h)<input id="planet-ra" name="raHours" type="number" min="0" step="any" aria-label="Right ascension in hours" title="Right ascension of date · 0 to under 24 hours"></label>
          <label>Dec (°)<input id="planet-dec" name="decDeg" type="number" min="-90" max="90" step="any" aria-label="Declination in degrees" title="Declination of date · −90° to 90°"></label>
        </div>
        <button id="planet-auto" type="button" hidden>Reset</button>
      </div>
      <figure class="sky-figure">
        <svg id="observing-sky" viewBox="-125 -121 250 242" role="img" aria-label="Sky above the site, north up, east left. The blue ring marks the target above the horizon. Select Messier points here or use the target catalogue." aria-describedby="selected-object-name observing-status forecast-position"></svg>
        <button id="expand-sky" type="button" title="Expand sky chart" aria-label="Expand sky chart" aria-haspopup="dialog"></button>
        <figcaption id="observing-status"></figcaption>
      </figure>
      <div id="visibility-estimate" role="status">
        <dl id="forecast-position" hidden>
          <div><dt>Altitude</dt><dd id="forecast-altitude"></dd></div>
          <div><dt>Azimuth</dt><dd id="forecast-azimuth"></dd></div>
          <div><dt><abbr title="Angular separation from the Moon">Moon sep.</abbr></dt><dd id="forecast-separation"></dd></div>
        </dl>
      </div>
      <details id="geometry-details"><summary><strong id="forecast-heading" role="status"></strong></summary>
        <p id="visibility-reason"></p>
        <p id="visual-limit"></p>
        <div id="stellar-calculation" class="calculation" hidden>
          <dl id="stellar-steps"></dl>
          <p id="stellar-note"></p>
        </div>
        <dl id="observing-metrics"></dl>
        <p class="observer-caption">Clear sky · saved geometry only</p>
      </details>
      <label class="instrument-choice" for="visual-instrument">Instrument<select id="visual-instrument"><option value="eye">Naked eye</option><option value="binoculars">10×50 binoculars</option><option value="telescope">Telescope</option></select></label>
      <details><summary>Atmosphere</summary><label for="observing-atmosphere">Optical depth · 555 nm<output id="observing-atmosphere-value" for="observing-atmosphere">0.05</output><input id="observing-atmosphere" type="range" min="0" max="0.3" step="any" value="0.05" /></label></details>
      <p id="observer-error" role="alert"></p>
      <details><summary>Criteria</summary><p id="planning-summary" role="status"></p><ul id="planning-conditions"></ul></details>
      </details></div>`;
  document.querySelector('.atlas-workspace').append(panel);
  const get = id => document.getElementById(id);
  get('site-results').append(get('results-template').content.cloneNode(true));
  get('spot-finder').before(get('astronomy'));
  panel.append(get('lamp-inspector'));
  get('inspector-close').innerHTML = icon('close');
  for (const [id, glyph] of [['spot-finder', 'moon'], ['scene-files', 'folder']]) {
    get(id).querySelector('summary').insertAdjacentHTML('afterbegin', icon(glyph));
  }
  const targetPicker = initTargetPicker(panel, scheduleDraw);
  for (const input of panel.querySelectorAll('input[type="search"]')) {
    const field = document.createElement('div');
    field.className = 'search-field';
    field.innerHTML = icon('search');
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'search-clear';
    clear.setAttribute('aria-label', input.id === 'search-input' ? 'Clear place search' : 'Clear catalogue search');
    clear.innerHTML = icon('close');
    clear.addEventListener('click', () => {
      input.value = '';
      input.focus({ preventScroll: true });
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    input.before(field);
    field.append(input, clear);
    if (input.id === 'search-input') {
      const shortcut = document.createElement('kbd');
      shortcut.setAttribute('aria-hidden', 'true');
      shortcut.textContent = /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
      field.append(shortcut);
    }
  }
  get('observing-date').value = new Date().toISOString().slice(0, 10);
  const telescopeCalculator = initTelescopeCalculator(get('observer-body'), () => draw());
  get('visual-instrument').parentElement.after(get('telescope-parameters'));
  function showForecast(state, heading, reason, position) {
    get('stellar-calculation').hidden = true;
    get('geometry-details').dataset.state = state;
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
  function updateBearing() {
    if (!map || !bearing) return;
    const target = geometry?.target;
    bearing.hidden = !target || target.altitudeDeg <= 0 || target.altitudeDeg >= 89.99;
    if (bearing.hidden) return;
    const origin = marker.getLngLat();
    const angle = target.azimuthDeg * Math.PI / 180;
    const start = map.project(origin);
    const end = map.project([origin.lng + .0001 * Math.sin(angle) / Math.cos(origin.lat * Math.PI / 180),
      origin.lat + .0001 * Math.cos(angle)]);
    const rotation = Math.atan2(end.x - start.x, start.y - end.y);
    const length = Math.min(innerHeight * .24, innerWidth * .29, 224);
    bearing.style.setProperty('--direction', rotation + 'rad');
    const label = TARGETS[get('observing-target').value].name;
    const degrees = target.azimuthDeg.toFixed(1) + '°';
    const button = bearing.querySelector('button');
    if (button.dataset.value !== label + degrees) {
      button.dataset.value = label + degrees;
      button.title = label + ' · azimuth ' + degrees + ' · Open astronomy';
      button.querySelector('strong').textContent = label.split(' · ')[0];
      button.setAttribute('aria-label', button.title);
      button.querySelector('small').textContent = 'AZ ' + degrees;
    }
    // Horizontal bearings need the caption above the sightline.
    const horizontal = Math.abs(Math.sin(rotation)) > .68;
    button.classList.toggle('above', horizontal);
    button.classList.toggle('align-left', !horizontal && start.x + Math.sin(rotation) * length > innerWidth - 180);
  }
  const charts = initSkyCharts(get('observing-sky'), get('observing-timeline'), () => ({ ...skyContext(), site: snapshot() }));
  const credits = new ResizeObserver(([entry]) => {
    get('view-atlas').style.setProperty('--attribution-height', Math.ceil(entry.contentRect.height) + 'px');
  });
  get('observing-sky').addEventListener('click', event => {
    const id = charts.pointAt(event);
    if (!id) return;
    get('observing-target').value = id;
    draw();
  });
  function openTarget(event) {
    event.stopPropagation();
    get('site-step').open = false;
    get('astronomy').open = true;
    openStudy();
    get('object-menu').querySelector('summary').focus();
  }
  get('time-object').addEventListener('click', openTarget);
  function cancelPlacement() { panel.classList.remove('placing-site'); placing = false; get('observer-place').textContent = 'Set on map'; get('observer-place').setAttribute('aria-pressed','false'); if(map) map.getCanvas().style.cursor = ''; }
  let drawFrame;
  function snapshot() {
    if (!site) return null;
    const planetOverride = targetPicker.override();
    return { ...site, target: get('observing-target').value, date: get('observing-date').value,
      ...(planetOverride ? { planetOverride } : {}),
      telescope: telescopeCalculator.snapshot(),
      ...(visualInstrument === undefined ? {} : { visualInstrument }),
      visualCalibration,
      regionalBackground,
      minute: +get('observing-time').value, opticalDepth: +get('observing-atmosphere').value };
  }
  const day = new Intl.DateTimeFormat('en-GB', { year: 'numeric', day: 'numeric', month: 'short', timeZone: 'UTC' });
  function draw() {
    const depth = +get('observing-atmosphere').value;
    get('observing-atmosphere-value').value = String(Number(depth.toPrecision(3)));
    get('observing-atmosphere').setAttribute('aria-valuetext', 'τ ' + Number(depth.toPrecision(3)));
    const targetId = get('observing-target').value;
    get('selected-object-name').textContent = TARGETS[targetId].name;
    get('sky-target').textContent = TARGETS[targetId].name;
    get('time-target').textContent = TARGETS[targetId].name;
    get('time-altitude').title = TARGETS[targetId].name + ' · altitude relative to the horizon';
    const base = Date.parse(get('observing-date').value + 'T12:00:00Z');
    const minute = +get('observing-time').value;
    const date = new Date(base + minute * 60000);
    const validDate = get('observing-date').validity.valid && Number.isFinite(date.getTime());
    const iso = validDate ? date.toISOString() : '';
    const clock = validDate ? iso.slice(11,16) + ' UTC' : 'Set date';
    get('observing-clock').textContent = clock;
    get('observing-clock').dataset.day = validDate ? day.format(date) : '';
    get('observing-time').parentElement.style.setProperty('--cursor', (minute / 14.4) + '%');
    get('observing-time').setAttribute('aria-valuetext', validDate ? iso.slice(0,10) + ' ' + clock : clock);
    get('observer-error').textContent = '';
    get('observing-date').setAttribute('aria-invalid', String(!get('observing-date').validity.valid));
    if (marker && map && site) {
      const current = marker.getLngLat();
      if (!current || current.lat !== site.latitudeDeg || current.lng !== site.longitudeDeg) {
        marker.setLngLat([site.longitudeDeg, site.latitudeDeg]);
      }
    }
    if (!site) {
      geometry = null;
      targetPicker.sync(iso);
      get('time-altitude').value = '—';
      get('visual-limit').textContent = '';
      showForecast('pending', 'Select site', '');
      onChange(null, null, null);
      return;
    }
    try {
      if (!validDate) throw new Error('Date range · 1900–2100');
      const location = { ...site, planetOverride: targetPicker.override() };
      geometry = observingGeometry(location, iso, TARGETS[targetId]);
      charts.draw({ base, minute, position: geometry, site: location, targetId });
      const t = geometry.target;
      get('site-summary').textContent = Math.abs(site.latitudeDeg).toFixed(4) + (site.latitudeDeg < 0 ? '° S' : '° N') +
        ' · ' + Math.abs(site.longitudeDeg).toFixed(4) + (site.longitudeDeg < 0 ? '° W' : '° E');
      get('observing-status').textContent = geometry.sun.altitudeDeg >= 0 ? 'Daylight' : geometry.sun.altitudeDeg > -18 ? 'Twilight' : geometry.moon.altitudeDeg >= 0 ? 'Moonlit night' : 'Moonless night';
      if (get('geometry-details').open) {
        const metrics = [['Airmass', t.airmass ? t.airmass.toFixed(2) + '×' : 'Below horizon'], ['Transmission', t.altitudeDeg >= 10 ? Math.round(100 * transmission(depth, t.airmass)) + '%' : 'Below 10°'], ['Moon phase', Math.round(100 * geometry.moonIlluminatedFraction) + '% lit'], ['Moon altitude', geometry.moon.altitudeDeg.toFixed(1) + '°']];
        get('observing-metrics').replaceChildren(...metrics.map(([label,value]) => {const d=document.createElement('div');const dt=document.createElement('dt'), dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;d.append(dt,dd);return d;}));
      }
    } catch (error) {
      geometry = null;
      showForecast('pending', error.message, '');
      charts.clear();
      for (const id of ['visual-limit', 'observing-status', 'observing-metrics']) get(id).replaceChildren();
    }
    targetPicker.sync(iso, geometry?.target);
    get('time-altitude').value = geometry ? geometry.target.altitudeDeg.toFixed(1) + '°' : '—';
    get('time-play').disabled = !validDate;
    get('observing-clock').parentElement.dataset.altitude = 'ALT ' + get('time-altitude').value;
    updateBearing();
    onChange(snapshot(), geometry?.target, geometry && planningDiagnostics(geometry, depth));
  }
  get('geometry-details').addEventListener('toggle', () => { if (get('geometry-details').open) draw(); });
  function applySiteCoordinates() {
    const fields = [get('observer-lat'), get('observer-lon')];
    fields.forEach(input => input.setAttribute('aria-invalid', String(!input.validity.valid)));
    if (!get('observer-form').checkValidity()) {
      get('site-summary').textContent = 'Using previous site';
      get('observer-error').textContent = 'Latitude ±85° · longitude ±180°';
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
  function scheduleDraw() {
    if (drawFrame) return;
    drawFrame = requestAnimationFrame(() => { drawFrame = null; draw(); });
  }
  for (const id of ['observing-target', 'observing-date', 'observing-time', 'observing-atmosphere']) {
    get(id).addEventListener('input', scheduleDraw);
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
    get('observer-place').textContent = 'Cancel';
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
    refreshSkyline: charts.refreshSkyline,
    updateVisibility(site, selected) {
      if (!geometry) return;
      const forecast = forecastVisibility({ geometry, observing: site, lampResult: selected, target: TARGETS[site.target] });
      const state = forecast.visible === null ? 'pending' : forecast.visible ? 'visible' : 'too-faint';
      showForecast(state, forecast.label, forecast.reason, geometry.target);
      showStellarCalculation(forecast);
      get('visual-limit').textContent = [
        Number.isFinite(forecast.skyMagArcsec2) ? 'Sky ≈ ' + forecast.skyMagArcsec2.toFixed(1) + ' mag/arcsec²' : '',
        Number.isFinite(selected.skyWm2sr) ? 'Lamps ' + Number((LM_PER_W_555 * 1e6 * selected.skyWm2sr).toPrecision(3)) + ' µcd/m²' : ''
      ].filter(Boolean).join(' · ');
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
      bearing = document.createElement('span');
      bearing.className = 'target-bearing';
      bearing.innerHTML = `<button type="button" class="bearing-target" aria-controls="astronomy">
        ${icon('star')}<span><strong></strong><small></small></span></button>`;
      bearing.querySelector('button').addEventListener('click', openTarget);
      anchor.append(bearing, pin);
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
      targetPicker.restore(saved.planetOverride);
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
