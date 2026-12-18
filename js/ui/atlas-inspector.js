import { resolvePhotometry, referenceIntensityCd } from '../model/ground-photometry.js';
import { effectiveDim } from '../model/lamp-output.js';

export function initInspector(sheet, onChange, onInspect = () => {}) {
  const panel = document.querySelector('#lamp-inspector');
  const trigger = document.getElementById('sky-panel-toggle');
  const targets = document.getElementById('observer-body');
  const close = document.querySelector('#inspector-close');
  const title = document.querySelector('#inspector-title');
  const kicker = document.querySelector('#inspector-kicker');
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
      ? 'Direct reading · ' + reading.lux + ' lx' : 'Use a direct lux reading';
    for (const [key, input] of Object.entries(inputs)) input.value = reading?.[key] ?? '';
    feedback.textContent = reading ? 'Uniform downward intensity · ' +
      Number(referenceIntensityCd(reading).toPrecision(4)) + ' cd at full output.' : '';
  }
  control('apply').onclick = () => {
    if (!selected) return;
    const directReference = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.valueAsNumber]));
    try { resolvePhotometry({...selected, directReference}); }
    catch (error) { feedback.textContent = error.message; return; }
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
      sheet.set(1);
    }
    panel.hidden = !open;
    panel.inert = !open;
    targets.hidden = open;
    const predictions = document.getElementById('predictions');
    if (open) panel.querySelector('.inspector-body').prepend(predictions);
    else document.getElementById('site-results').prepend(predictions);
    onInspect(open ? selected : null);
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
    setLamp(next, activeDim = 1, synthetic = false) {
      if (selected !== next) {
        selected = next;
        if (next && !panel.hidden) onInspect(next);
        reference.open = false;
        syncReading();
      }
      if (!next) setOpen(false);
      if (next) activeDim = effectiveDim(next, activeDim);
      const key = next && JSON.stringify([next.id, next.heightM, next.wattage, next.efficacyLmW, next.ufr, next.downExponent, next.cct, next.lat, next.lon, activeDim, synthetic, next.directReference]);
      if (key === readoutKey) return;
      readoutKey = key;
      kicker.textContent = synthetic ? 'Synthetic lamp' : 'Lamp inspector';
      title.textContent = next ? next.id : 'Select a lamp';
      location.hidden = !next;
      specs.hidden = !next;
      if (next) {
        location.textContent = synthetic ?
          'Local grid · x ' + next.position[0] + ' m · y ' + next.position[1] + ' m' :
          next.lat.toFixed(5) + '°, ' + next.lon.toFixed(5) + '°';
        specs.textContent = next.heightM + ' m mounting height · ' +
          Math.round(next.wattage) + ' W · ' + Math.round(resolvePhotometry(next).ufr * 100) + (next.directReference ? '% effective upward flux' : '% upward flux') +
          (next.cct ? ' · ' + next.cct + ' K' : '');
      }
    }
  };
}

