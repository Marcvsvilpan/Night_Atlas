import { effectiveDim } from '../model/lamp-output.js';
import { initAtlasSheet } from './atlas-sheet.js';

export function initInspector() {
  const panel = document.querySelector('#lamp-inspector');
  const trigger = document.querySelector('[data-sheet-panel][aria-controls="lamp-inspector"]');
  const close = document.querySelector('#inspector-close');
  const title = document.querySelector('#inspector-title');
  const kicker = document.querySelector('#inspector-kicker');
  const location = document.querySelector('#inspector-location');
  const specs = document.querySelector('#inspector-specs');
  let returnFocus;
  let readoutKey;

  const resetSheet = initAtlasSheet(panel, () => setOpen(false, { focus: true }));

  function setOpen(open, { focus = false, origin } = {}) {
    const wasHidden = panel.hidden;
    if (open) {
      if (wasHidden) resetSheet();
      document.getElementById('atlas-tools-panel').open = false;
    }
    if (open && (origin || wasHidden)) returnFocus = origin ?? trigger;
    panel.hidden = !open;
    panel.inert = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open && focus) close.focus({ preventScroll: true });
    if (!open && focus) {
      const target = returnFocus?.isConnected && !returnFocus.closest('[hidden], details:not([open])') ? returnFocus : trigger;
      target.focus({ preventScroll: true });
    }
  }
  trigger.addEventListener('click', () => setOpen(panel.hidden, { focus: true }));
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
      if (next) activeDim = effectiveDim(next, activeDim);
      const key = next && JSON.stringify([next.id, next.heightM, next.wattage, next.efficacyLmW, next.ufr, next.downExponent, next.cct, next.lat, next.lon, activeDim, synthetic]);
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
          Math.round(next.wattage) + ' W · ' + Math.round(next.ufr * 100) + '% upward flux' +
          (next.cct ? ' · ' + next.cct + ' K' : '');
      }
    }
  };
}

