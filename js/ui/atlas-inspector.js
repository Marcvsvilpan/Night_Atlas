import { resolvePhotometry, referenceIntensityCd } from '../model/ground-photometry.js?v=95b15c103252';
import { effectiveDim } from '../model/lamp-output.js?v=95b15c103252';

export function initInspector(sheet, onChange, onInspect = () => {}) {
  const panel = document.querySelector('#lamp-inspector');
  const trigger = document.getElementById('sky-panel-toggle');
  const targets = document.getElementById('observer-body');
  const close = document.querySelector('#inspector-close');
  const title = document.querySelector('#inspector-title');
  const location = document.querySelector('#inspector-location');
  const specs = document.querySelector('#inspector-specs');
  let returnFocus;
  let readoutKey, selected;
  const control = id => document.getElementById('fx-' + id);
  const reference = control('reference');
  const feedback = control('feedback');
  const inputs = {lux: control('lux'), radiusM: control('radius'), separationM: control('gap')};
  function syncReading() {
    const reading = selected?.directReference;
    control('edit-watt').disabled = control('edit-ufr').disabled = Boolean(reading);
    control('reset').hidden = !reading;
    reference.querySelector('summary').textContent = reading
      ? 'Calibration · ' + reading.lux + ' lx' : 'Calibration';
    for (const [key, input] of Object.entries(inputs)) {
      input.value = reading?.[key] ?? '';
      input.removeAttribute('aria-invalid');
    }
    feedback.textContent = reading ? 'Downward · ' +
      Number(referenceIntensityCd(reading).toPrecision(4)) + ' cd' : '';
  }
  control('apply').onclick = () => {
    if (!selected) return;
    const directReference = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.valueAsNumber]));
    try { resolvePhotometry({...selected, directReference}); }
    catch (error) {
      let first;
      for (const [key, input] of Object.entries(inputs)) {
        const v = directReference[key];
        const bad = !Number.isFinite(v) || (key === 'radiusM' ? v < 0 : v <= 0);
        input.setAttribute('aria-invalid', String(bad));
        if (bad) first ??= input;
      }
      feedback.textContent = error.message;
      first?.focus();
      return;
    }
    selected.directReference = directReference;
    syncReading();
    onChange();
  };
  control('reset').onclick = () => {
    if (!selected) return;
    delete selected.directReference;
    syncReading();
    onChange();
  };

  function setOpen(open, { focus = false, origin } = {}) {
    if (panel.hidden === !open) return;
    if (open) {
      returnFocus = origin ?? document.querySelector('[data-mode="place_light"]');
      document.getElementById('atlas-fixture-panel').open = true;
      document.getElementById('atlas-tools-panel').open = false;
    }
    panel.hidden = !open;
    panel.inert = !open;
    targets.hidden = open;
    const predictions = document.getElementById('predictions');
    if (open) panel.querySelector('.street-stats').after(predictions);
    else document.getElementById('site-results').prepend(predictions);
    onInspect(open ? selected : null);
    if (open) sheet.set(1);
    trigger.setAttribute('aria-controls', open ? panel.id : targets.id);
    if (open) panel.scrollTop = 0;
    if (focus) {
      const target = open ? close : returnFocus?.isConnected ? returnFocus : trigger;
      target.focus({ preventScroll: true });
    }
  }
  close.addEventListener('click', () => setOpen(false, { focus: true }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !panel.hidden &&
        !document.getElementById('view-atlas').inert && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      setOpen(false, { focus: true });
    }
  });

  return {
    open: options => setOpen(true, options),
    close: (options = { focus: true }) => setOpen(false, options),
    setLamp(next, activeDim = 1, localGrid = false) {
      if (selected !== next) {
        selected = next;
        if (next && !panel.hidden) onInspect(next);
        reference.open = false;
        syncReading();
      }
      if (!next) setOpen(false);
      if (next) activeDim = effectiveDim(next, activeDim);
      const key = next && JSON.stringify([next.id, next.heightM, next.wattage, next.efficacyLmW, next.ufr, next.downExponent, next.cct, next.lat, next.lon, activeDim, localGrid, next.directReference]);
      if (key === readoutKey) return;
      readoutKey = key;
      title.textContent = next ? next.id : 'Select a lamp';
      location.hidden = !next;
      specs.hidden = !next;
      if (next) {
        location.textContent = localGrid ?
          'Local grid · x ' + next.position[0] + ' m · y ' + next.position[1] + ' m' :
          next.lat.toFixed(5) + '°, ' + next.lon.toFixed(5) + '°';
        specs.textContent = next.heightM + ' m · ' +
          Math.round(next.wattage) + ' W · ' + Math.round(resolvePhotometry(next).ufr * 100) + (next.directReference ? '% effective uplight' : '% uplight') +
          (next.cct ? ' · ' + next.cct + ' K' : '');
      }
    }
  };
}

