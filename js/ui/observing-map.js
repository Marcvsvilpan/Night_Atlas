import { mapCenter } from '../model/atlas-utils.js';
import { researchVisualLimit, targetVisibility } from '../model/research-visual-limit.js';
import { initTelescopeCalculator } from './telescope-calculator.js';
import { TARGETS, observingGeometry, planningDiagnostics } from '../model/observing-model.js';
import { initTargetPicker, targetMagnitudeLabel } from './target-picker.js';

export function initObservingMap(onChange, openStudy) {
  const panel = document.createElement('aside'); panel.id = 'observing-panel'; panel.setAttribute('aria-labelledby', 'observing-title');
  panel.innerHTML = `<header class="observing-heading"><h2 id="observing-title">Observing targets</h2><button id="observer-collapse" class="btn">Close</button></header>
    <div id="observer-body">
      <details id="site-step"><summary>Observing site</summary>
        <div class="site-navigation">
          <div class="map-place"><strong id="map-place-name">Streetlight map</strong><span id="map-source">Loading live map…</span></div>
          <div class="site-search" hidden>
            <div class="search-wrap">
              <input id="search-input" aria-controls="search-dropdown" aria-expanded="false" aria-describedby="place-search-status" class="search-input" type="text" placeholder="Search for a city" aria-label="Search for a city" autocomplete="off" />
              <p id="place-search-status" role="status" class="observer-caption"></p><div id="search-dropdown" class="search-dropdown"></div>
            </div>
            <div>
              <label class="dock-section-label" for="city-preset-select">Site presets</label>
              <select id="city-preset-select" class="city-select"></select>
            </div>
          </div>
          <p class="observer-caption">Selecting a preset updates the map and observing site. Select a map position or enter coordinates to refine the location.</p>
        </div>
        <p id="observer-location"></p>
        <button id="observer-place" class="btn" disabled title="Map placement becomes available when the live map loads">Select on map</button><form id="observer-form"><div class="observer-fields"><label>Latitude °N<input id="observer-lat" aria-describedby="observer-error" type="number" min="-85" max="85" step="any" required></label><label>Longitude °E<input id="observer-lon" aria-describedby="observer-error" type="number" min="-180" max="180" step="any" required></label></div></form></details>
      <label class="instrument-choice" for="visual-instrument">Observing instrument<select id="visual-instrument"><option value="eye">Naked eye</option><option value="binoculars">Binoculars · 10×50</option><option value="telescope">Telescope</option></select></label>
      <div id="visibility-estimate" role="status"></div>
      <details id="object-menu" class="object-menu"><summary class="btn">Object · <span id="selected-object-name">Polaris</span></summary><div class="object-menu-body"><label for="observing-target">Select object</label><select id="observing-target"></select></div></details><div class="observer-fields"><label>Observing date (UTC)<input id="observing-date" aria-describedby="observer-error" type="date" min="1900-01-01" max="2100-12-30" required></label><label for="observing-atmosphere">Atmospheric optical depth τ<output id="observing-atmosphere-value" for="observing-atmosphere">0.05</output><input id="observing-atmosphere" type="range" min="0" max="0.3" step="any" value="0.05" aria-describedby="atmosphere-help" /></label></div><div class="observer-time"><label for="observing-time">Time</label><output id="observing-clock" for="observing-time"></output><input id="observing-time" type="range" min="0" max="1440" step="10" value="480"></div>
      <p id="atmosphere-help" class="observer-caption">τ 0–0.30 · dimensionless optical depth at 555 nm. Higher values produce greater stellar extinction.</p><p id="visual-limit" role="status"></p><ul id="visual-list" aria-label="Observing targets" aria-live="polite"></ul>
      <p id="observer-error" role="alert"></p><details id="geometry-details"><summary>Sky position and observing times</summary><svg id="observing-sky" viewBox="0 0 320 235" role="img" aria-label="Sky view: north up, east left, zenith at center"></svg><p id="observing-status" role="status"></p><dl id="observing-metrics"></dl><h3>24-hour observing interval</h3><svg id="observing-timeline" viewBox="0 0 320 80" role="img" aria-label="Target altitude and moonless astronomical darkness"></svg><p class="observer-caption">The amber curve shows target altitude; shaded intervals indicate moonless astronomical night. The interval runs from noon to noon UTC.</p></details>
      <details><summary>Lamp contribution analysis</summary><div id="site-results"></div></details></div>`;
  document.querySelector('.atlas-workspace').append(panel);
  const get = id => document.getElementById(id);
  const targetPicker = initTargetPicker(panel);
  get('observing-date').value = new Date().toISOString().slice(0, 10);
  const telescopeCalculator = initTelescopeCalculator(get('observer-body'), () => draw());
  let visualInstrument = 'eye';
  get('visual-instrument').addEventListener('change', () => {
    visualInstrument = get('visual-instrument').value;
    get('telescope-parameters').open = visualInstrument === 'telescope';
    draw();
  });
  let visualCalibration = null;
  let regionalBackground = null;
  let site = null;
  let map, marker, placing = false, beforePlace, timelineKey, samples, geometry;
  const svgNode = (tag, attrs, text) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v); if(text) el.textContent=text; return el; };
  function cancelPlacement() { placing = false; get('observer-place').textContent = 'Select on map'; get('observer-place').setAttribute('aria-pressed','false'); if(map) map.getCanvas().style.cursor = ''; }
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
    get('selected-object-name').textContent = TARGETS[get('observing-target').value].name;
    targetPicker.sync();
    get('observer-error').textContent = '';
    get('observing-date').setAttribute('aria-invalid', String(!get('observing-date').validity.valid));
    if (marker && map && site) marker.setLngLat([site.longitudeDeg, site.latitudeDeg]);
    if (!site) {
      geometry = null;
      get('observer-location').textContent = 'No observing site selected.';
      get('visual-limit').textContent = 'Select an observing site to calculate target geometry.';
      get('visibility-estimate').textContent = 'Select an observing site to estimate target visibility.';
      get('site-step').open = true;
      onChange(null, null, null);
      return;
    }
    try {
      const base = Date.parse(get('observing-date').value + 'T12:00:00Z');
      if (!get('observing-date').validity.valid || !Number.isFinite(base)) throw new Error('Select a valid observing date between 1900 and 2100.');
      const minute = +get('observing-time').value, date = new Date(base + minute * 60000);
      geometry = observingGeometry(site, date.toISOString(), TARGETS[get('observing-target').value]);
      const t = geometry.target, depth = +get('observing-atmosphere').value;
      get('observing-clock').textContent = date.toISOString().slice(5,16).replace('T',' ') + ' UTC';
      get('observing-time').setAttribute('aria-valuetext',get('observing-clock').textContent);
      get('observer-location').textContent = Math.abs(site.latitudeDeg).toFixed(4) + '° ' + (site.latitudeDeg < 0 ? 'S' : 'N') + ', ' + Math.abs(site.longitudeDeg).toFixed(4) + '° ' + (site.longitudeDeg < 0 ? 'W' : 'E') + ' · observer';
      get('observing-status').textContent = t.altitudeDeg < 0 ? 'Target below the horizon' : geometry.sun.altitudeDeg >= -18 ? 'Twilight or daylight' : geometry.moon.altitudeDeg >= 0 ? 'Astronomical night · Moon above horizon' : 'Astronomical night · Moon below horizon';
      if (get('geometry-details').open) {
        const metrics = [['Target altitude', t.altitudeDeg.toFixed(1) + '°'], ['Azimuth from true north', t.azimuthDeg.toFixed(0) + '°'], ['Airmass', t.airmass ? t.airmass.toFixed(2) + '×' : 'Below horizon'], ['Target transmission', t.altitudeDeg >= 10 ? Math.round(100 * Math.exp(-depth * t.airmass)) + '%' : 'Below model limit'], ['Moon separation', t.moonSeparationDeg.toFixed(0) + '°'], ['Lunar illuminated fraction', Math.round(100 * geometry.moonIlluminatedFraction) + '%']];
        get('observing-metrics').replaceChildren(...metrics.map(([label,value]) => {const d=document.createElement('div');const dt=document.createElement('dt'), dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;d.append(dt,dd);return d;}));
        const sky = get('observing-sky'); sky.replaceChildren();
        for (const r of [32,64,96]) sky.append(svgNode('circle',{cx:160,cy:116,r,fill:'none',stroke:'#3c4147'}));
        sky.append(svgNode('path',{d:'M64 116H256 M160 20V212',stroke:'#33383e'}));
        for (const [text,x,y] of [['N',160,13],['E',50,120],['W',270,120],['S',160,230],['Zenith',160,108]]) sky.append(svgNode('text',{x,y,'text-anchor':'middle',fill:'#aeb6bf','font-size':11},text));
        for (const [body,name,color] of [[t,'Target','#efbc82'],[geometry.moon,'Moon','#c5d8ec'],[geometry.sun,'Sun','#e9da89']]) {
          if(body.altitudeDeg < 0) continue;
          const r = (90-body.altitudeDeg)/90*96, az=body.azimuthDeg*Math.PI/180, x=160-r*Math.sin(az), y=116-r*Math.cos(az);
          sky.append(svgNode('circle',{cx:x,cy:y,r:4,fill:color}),svgNode('text',{x:x+7,y:y-7,class:'sky-object-label','font-size':11},name));
        }
        const key=[base,site.latitudeDeg,site.longitudeDeg,get('observing-target').value].join();
        if(key!==timelineKey) {samples=Array.from({length:145},(_,i)=>observingGeometry(site,new Date(base+i*600000).toISOString(),TARGETS[get('observing-target').value]));timelineKey=key;}
        const timeline=get('observing-timeline');timeline.replaceChildren();
        samples.slice(0,-1).forEach((r,i)=> {if(r.sun.altitudeDeg < -18 && r.moon.altitudeDeg < 0) timeline.append(svgNode('rect',{x:i*320/144,y:0,width:320/144+0.1,height:60,fill:'#34434d'}));});
        timeline.append(svgNode('path',{d:'M0 60H320',stroke:'#69727a'}),svgNode('polyline',{points:samples.map((r,i)=>i*320/144+','+(60-Math.max(0,r.target.altitudeDeg)*.6)).join(' '),fill:'none',stroke:'#efbc82','stroke-width':2}),svgNode('path',{d:'M'+minute/1440*320+' 0V60',stroke:'#f4f4ee'}));
        for(const [x,label] of [[0,'12:00'],[80,'18:00'],[160,'00:00'],[240,'06:00'],[288,'12:00']]) timeline.append(svgNode('text',{x,y:77,fill:'#aeb6bf','font-size':10},label));
      }

    } catch(error) { geometry=null;get('observing-clock').textContent='Unavailable';get('observing-time').setAttribute('aria-valuetext','Unavailable');get('visual-list').replaceChildren();get('visual-limit').textContent='';get('observer-error').textContent=error.message;get('observing-status').textContent='Calculation unavailable';get('observing-metrics').replaceChildren();get('observing-sky').replaceChildren();get('observing-timeline').replaceChildren(); }
    onChange(snapshot(), geometry?.target, geometry && planningDiagnostics(geometry, snapshot().opticalDepth));
  }
  get('geometry-details').addEventListener('toggle', () => { if (get('geometry-details').open) draw(); });
  function applySiteCoordinates() {
    const fields = [get('observer-lat'), get('observer-lon')];
    fields.forEach(input => input.setAttribute('aria-invalid', String(!input.validity.valid)));
    if (!get('observer-form').checkValidity()) {
      get('observer-error').textContent = 'Enter latitude from −85° to 85° and longitude from −180° to 180°.';
      get('observer-form').reportValidity();
      return;
    }
    cancelPlacement();
    site = { elevationM: 0, ...site, latitudeDeg: +get('observer-lat').value, longitudeDeg: +get('observer-lon').value };
    draw();
    if (map) map.easeTo({ center: [site.longitudeDeg, site.latitudeDeg], duration: 0 });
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
  get('observer-place').addEventListener('click',()=>{if(placing)return cancelPlacement();beforePlace?.();placing=true;get('observer-place').textContent='Cancel site placement';get('observer-place').setAttribute('aria-pressed','true');map.getCanvas().style.cursor='crosshair';});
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
      if (!geometry) { get('visibility-estimate').textContent = 'Visibility unavailable · Select a valid date and observing site.'; return; }
      const limit = researchVisualLimit({ geometry, observing: site, lampResult: selected });
      const visibility = targetVisibility({ targetId: site.target, target: TARGETS[site.target], geometry, lampResult: selected, limit });
      const estimate = get('visibility-estimate');
      estimate.dataset.state = visibility.status;
      estimate.replaceChildren();
      const heading = document.createElement('strong');
      heading.textContent = visibility.label;
      const reason = document.createElement('p');
      reason.textContent = visibility.reason;
      const assumptions = document.createElement('p');
      assumptions.className = 'observer-caption';
      assumptions.textContent = Number.isFinite(limit.magnitude)
        ? 'Hypothetical stellar limiting magnitude: ' + limit.magnitude.toFixed(2) + ' V mag. Includes configured lamp contributions, atmospheric extinction and an assumed natural sky brightness of 21.7 mag/arcsec². ' +
          (site.regionalBackground ? 'The saved regional background is included. ' : 'Unspecified regional light pollution is assumed to be zero. ') +
          'The model assumes a 7 mm pupil and ideal optical throughput. Empirical accuracy has not been assessed.'
        : 'The estimate requires an unobstructed sightline at or above 10°, moonless astronomical night, and lamp radiance or a saved regional background.';
      estimate.append(heading, reason, assumptions);
      get('visual-limit').textContent = !Number.isFinite(selected.skyWm2sr) ? 'Lamp contribution unavailable · ' + (selected.reason || 'No finite radiance estimate.') :
        'Modeled lamp luminance toward ' + TARGETS[site.target].name + ' · ' + Number((683e6 * selected.skyWm2sr).toPrecision(3)) + ' µcd/m²';
      const object = TARGETS[site.target];
      const position = geometry;
      const result = selected;
      {
        const altitudeDeg = position.target.altitudeDeg;
        const status = altitudeDeg <= 0 || result.obstruction?.status === 'below_horizon' ? 'Below horizon'
          : result.obstruction?.status === 'building_blocked' ? 'Blocked by building'
          : !Number.isFinite(altitudeDeg) || altitudeDeg > 90 ? 'Geometry unavailable'
          : altitudeDeg < 10 ? 'Below model limit'
          : result.obstruction?.status === 'unobstructed' ? 'Clear modeled sightline' : 'Sightline unavailable';
        const row = document.createElement('li');
        const title = document.createElement('strong'), detail = document.createElement('span');
        title.textContent = object.name;
        detail.textContent = targetMagnitudeLabel(site.target) + ' · ' + altitudeDeg.toFixed(1) + '° altitude' + (status === 'Below model limit' ? ' · Above the horizon but below the 10° model limit' : '');
        const sightline = document.createElement('span');
        sightline.textContent = status;
        row.append(title, detail, sightline);
        for (const diagnostic of planningDiagnostics(position, site.opticalDepth).conditions) {
          const check = document.createElement('span');
          check.className = 'planning-check';
          check.dataset.state = diagnostic.passed === null ? 'unavailable' : diagnostic.passed ? 'met' : 'not-met';
          const label = diagnostic.passed === null ? 'Unavailable' : diagnostic.passed ? 'Met' : 'Not met';
          check.textContent = label + ' · ' + diagnostic.label + ' · ' + diagnostic.value;
          row.append(check);
        }
        get('visual-list').replaceChildren(row);
      }
    },
    attachMap(instance, callback) {
      map = instance;
      beforePlace = callback;
      get('observer-place').disabled = false;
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
        get('observer-place').focus({ preventScroll: true });
      });
      const anchor = document.createElement('div');
      anchor.className = 'observer-marker-anchor';
      anchor.append(pin);
      marker = new globalThis.maplibregl.Marker({ element: anchor, anchor: 'bottom' });
      if (!site) {
        const center = map.getCenter();
        site = { latitudeDeg: center.lat, longitudeDeg: center.lng, elevationM: 0 };
        get('observer-lat').value = site.latitudeDeg;
        get('observer-lon').value = site.longitudeDeg;
      }
      draw();
      marker.addTo(map);
    },
    dispose() {
      if (drawFrame != null) cancelAnimationFrame(drawFrame);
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
      map?.easeTo({ center: [site.longitudeDeg, site.latitudeDeg], duration: 0 });
    }
  };
}
