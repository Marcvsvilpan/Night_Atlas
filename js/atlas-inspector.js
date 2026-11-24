import { computeLightSpreadRadiusM, previewGroundIlluminanceAt } from './atlas-preview-physics.js';
import { initAtlasSheet } from './atlas-sheet.js';
import { luxCssColor, sampleLuxDots } from './lux-palette.js';
import { syntheticCorridor } from './study-example.js';

const NEAR_M = 5;
const FAR_M = 15;
const corridor = syntheticCorridor();
const [west, south, east, north] = corridor.receivers;

function luxAt(radius, lamp, dim = 1) {
  return previewGroundIlluminanceAt(radius, lamp.heightM, lamp.wattage, lamp.efficacyLmW, dim, lamp.ufr, lamp.downExponent);
}

function canvasContext(canvas, width, height) {
  if (!width || !height) return null;
  const scale = Math.min(2, devicePixelRatio);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

export function initInspector() {
  const panel = document.querySelector('#lamp-inspector');
  const trigger = document.querySelector('[data-sheet-panel][aria-controls="lamp-inspector"]');
  const close = document.querySelector('#inspector-close');
  const metrics = document.querySelector('#falloff-readouts');
  const title = document.querySelector('#inspector-title');
  const kicker = document.querySelector('#inspector-kicker');
  const nearReadout = document.querySelector('#falloff-near');
  const farReadout = document.querySelector('#falloff-far');
  const empty = document.querySelector('#falloff-empty');
  const location = document.querySelector('#inspector-location');
  const specs = document.querySelector('#inspector-specs');
  const measurementSection = document.querySelector('#measurements-heading').parentElement;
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
        !document.getElementById('view-atlas').inert) {
      event.preventDefault();
      setOpen(false, { focus: true });
    }
  });

  return {
    open: options => setOpen(true, options),
    close: (options = { focus: true }) => setOpen(false, options),
    setLamp(next, activeDim = 1, synthetic = false) {
      const key = next && JSON.stringify([next.id, next.heightM, next.wattage, next.efficacyLmW, next.ufr, next.downExponent, next.cct, next.lat, next.lon, activeDim, synthetic]);
      if (key === readoutKey) return;
      readoutKey = key;
      kicker.textContent = synthetic ? 'Synthetic lamp' : 'Lamp inspector';
      title.textContent = next ? next.id : 'Select a lamp';
      empty.hidden = Boolean(next);
      metrics.hidden = !next;
      location.hidden = !next;
      specs.hidden = !next;
      measurementSection.hidden = !next;
      if (next) {
        location.textContent = synthetic ?
          'Local grid · x ' + next.position[0] + ' m · y ' + next.position[1] + ' m' :
          next.lat.toFixed(5) + '°, ' + next.lon.toFixed(5) + '°';
        specs.textContent = next.heightM + ' m mounting height · ' +
          Math.round(next.wattage) + ' W · ' + Math.round(next.ufr * 100) + '% upward flux' +
          (next.cct ? ' · ' + next.cct + ' K' : '');
        const near = luxAt(NEAR_M, next, activeDim);
        const far = luxAt(FAR_M, next, activeDim);
        const format = value => value.toLocaleString('en', { maximumFractionDigits: 2 });
        nearReadout.textContent = format(near) + ' lx';
        farReadout.textContent = format(far) + ' lx';
      }
    }
  };
}

export function initCorridorPreview(inspector) {
  const base = document.querySelector('#corridor-map');
  const overlay = document.createElement('canvas');
  overlay.className = 'corridor-lux';
  overlay.setAttribute('aria-hidden', 'true');
  base.after(overlay);
  const layerGroup = document.querySelector('#preview-layers');
  const lampsRoot = document.querySelector('#preview-lamps');
  const legend = document.querySelector('#atlas-lux-key');
  const layerButtons = [...layerGroup.querySelectorAll('button')];
  const layerContext = document.querySelector('#layer-context');
  const lamps = corridor.lamps.map(lamp => ({
    id: lamp.id, position: lamp.position, heightM: lamp.position[2],
    wattage: lamp.lumens / 130, efficacyLmW: 130, ufr: lamp.photometry.upwardFraction,
    downExponent: lamp.photometry.downExponent
  }));
  let selected = lamps[1];
  let dim = 1;
  let planWidth = 0;
  let planHeight = 0;
  const mobile = matchMedia('(max-width: 760px)');

  function place(x, y, width, height) {
    const scale = mobile.matches ? 0.75 : 1;
    const pixelsPerM = scale * Math.min(width / (east - west + 17), height / (north - south + 8));
    const centerY = height * (mobile.matches ? 0.27 : 0.5);
    return [width / 2 + (x - (west + east) / 2) * pixelsPerM, centerY - y * pixelsPerM];
  }
  const buttons = lamps.map(lamp => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'map-lamp';
    button.textContent = lamp.id;
    button.setAttribute('aria-label', 'Synthetic lamp ' + lamp.id);
    button.setAttribute('aria-pressed', String(lamp === selected));
    button.addEventListener('click', event => {
      selected = lamp;
      buttons.forEach((marker, index) => marker.setAttribute('aria-pressed', String(lamps[index] === selected)));
      inspector.setLamp(lamp, dim, true);
      inspector.open({ focus: event.detail === 0, origin: button });
      paintOverlay();
    });
    lampsRoot.append(button);
    return button;
  });

  function paintOverlay() {
    const drawing = canvasContext(overlay, planWidth, planHeight);
    if (!drawing) return;
    const { ctx, width, height } = drawing;
    const [lampX, lampY] = selected.position;
    const [x, y] = place(lampX, lampY, width, height);
    const [nextX] = place(lampX + 1, lampY, width, height);
    const radiusM = computeLightSpreadRadiusM(selected.heightM, selected.ufr);
    const scale = nextX - x;
    for (const dot of sampleLuxDots(radiusM, radius => luxAt(radius, selected, dim))) {
      ctx.beginPath();
      ctx.arc(x + dot.x * scale, y - dot.y * scale, dot.radiusM * scale, 0, 2 * Math.PI);
      ctx.fillStyle = luxCssColor(dot.color);
      ctx.fill();
    }
  }

  function paintPlan() {
    const drawing = canvasContext(base, planWidth, planHeight);
    if (!drawing) return;
    const { ctx, width, height } = drawing;
    const point = (x, y) => place(x, y, width, height);
    const polygon = (ring, fill, stroke) => {
      ctx.beginPath();
      ring.forEach(([x, y], i) => i === 0 ? ctx.moveTo(...point(x, y)) : ctx.lineTo(...point(x, y)));
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    };
    ctx.fillStyle = '#0b0c0e';
    ctx.fillRect(0, 0, width, height);
    const [left] = point(-4, 0), [right] = point(4, 0);
    ctx.fillStyle = '#232529';
    ctx.fillRect(left, 0, right - left, height);
    ctx.strokeStyle = '#747671';
    ctx.setLineDash([6, 10]);
    const [center] = point(0, 0);
    ctx.beginPath(); ctx.moveTo(center, 0); ctx.lineTo(center, height); ctx.stroke();
    ctx.setLineDash([]);
    for (const building of corridor.buildings) polygon(building.rings[0], '#292c2f', '#565c62');
    ctx.font = '12px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bac0c7';
    ctx.fillText('Buildings', ...point(-8.5, -27));
    buttons.forEach((button, index) => {
      const [x, y] = point(...lamps[index].position);
      button.style.translate = (x - 18) + 'px ' + (y - 18) + 'px';
    });
    paintOverlay();
  }
  const observer = new ResizeObserver(([{ contentRect }]) => {
    ({ width: planWidth, height: planHeight } = contentRect);
    paintPlan();
  });
  observer.observe(base);
  layerButtons.forEach(button => button.addEventListener('click', () => {
    const showLux = button.dataset.previewLayer === 'lux';
    overlay.classList.toggle('map-layer-off', !showLux);
    legend.hidden = !showLux;
    layerContext.textContent = showLux ? 'Synthetic prediction · no field readings' : 'Site plan · streets, buildings and fixture locations';
    layerButtons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
  }));
  legend.hidden = false;
  inspector.setLamp(selected, dim, true);
  return nextDim => {
    dim = nextDim;
    inspector.setLamp(selected, dim, true);
    paintOverlay();
  };
}
