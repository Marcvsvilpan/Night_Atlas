import { PLANNER_SKY, STELLAR_MARGIN_MAG, ZENITH_LIMIT_MAG } from '../model/planner-physics.js?v=95b15c103252';
import { exportScene, readScene, replayScene } from '../model/installation.js?v=95b15c103252';

const get = id => document.getElementById(id);
const number = value => Number(value.toPrecision(3));
const lumens = value => value.toLocaleString('en-US', { maximumFractionDigits: 2 });

export function downloadScene(state, filename) {
  const json = JSON.stringify(exportScene(state), null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Replay a separate saved scene. The example never edits the map's lamps.
export async function initLampExample() {
  const slider = get('example-up'), reset = get('example-reset'), save = get('example-export');
  const status = get('example-status');
  try {
    const url = new URL('../../docs/examples/one-lamp.json', import.meta.url);
    url.search = new URL(import.meta.url).search;
    const response = await fetch(url);
    if (!response.ok) throw Error('Example scene could not be loaded.');
    const state = readScene(await response.json());
    const nano = value => (value * 1e9).toFixed(2);
    const description = 'Polaris · 7 Dec 2026, 05:00 UTC · Optical depth 0.05';
    function update() {
      if (status.textContent !== description) status.textContent = description;
      state.scene.fixtures[0].ufr = slider.valueAsNumber / 100;
      const { contributions: [lamp], pathsWm2sr, skyWm2sr, forecast } = replayScene(state);
      get('example-percent').value = slider.value + '%';
      slider.setAttribute('aria-valuetext', slider.value + '% upward');
      get('example-flux').textContent = lumens(lamp.downwardLm) + ' lm down · ' + lumens(lamp.upwardLm) + ' lm up';
      get('example-lux').textContent = lamp.groundLux.toFixed(2) + ' lx';
      get('example-sky').textContent = nano(skyWm2sr) + ' nW m⁻² sr⁻¹';
      document.querySelector('.example-bar span').style.width = 100 * pathsWm2sr.direct / skyWm2sr + '%';
      get('example-direct').textContent = nano(pathsWm2sr.direct) + ' from uplight';
      get('example-reflected').textContent = nano(pathsWm2sr.ground) + ' via pavement';
      get('example-limit').textContent = 'Estimated naked-eye limit · ' + forecast.limitingMagnitude.toFixed(2) + ' mag';
    }
    update();
    slider.addEventListener('input', update);
    reset.addEventListener('click', () => { slider.value = slider.defaultValue; update(); });
    save.addEventListener('click', () => {
      try {
        downloadScene(state, 'one-lamp-' + slider.value + '-percent.json');
        status.textContent = 'Example exported at ' + slider.value + '% uplight. Open Scene → Import on the map to replay it.';
      } catch (error) { status.textContent = error.message; }
    });
    slider.disabled = reset.disabled = save.disabled = false;
  } catch {
    status.textContent = 'The example could not load. Reload this page to try again. The equations are still available below.';
  }
}

// Only format quantities already returned by the model. No second solver
// in the inspector, which switches between one lamp and the whole scene.
function rows(id, pairs) {
  const list = get(id);
  list.hidden = !pairs.length;
  list.replaceChildren(...pairs.map(([name, value]) => {
    const row = document.createElement('div');
    const label = document.createElement('dt'), output = document.createElement('dd');
    label.textContent = name;
    output.textContent = value;
    row.append(label, output);
    return row;
  }));
}

export function showLampCalculation(scene, reading, lamp) {
  const current = scene.skyModel === PLANNER_SKY;
  const hasRay = Number.isFinite(lamp?.distanceM);
  const model = current ? 'Rayleigh scattering' : 'Earlier model · mixed scattering';
  const source = hasRay ? (lamp.exponent === 1 ? 'Cosine beam' : 'Uniform beam from reading') :
    lamp ? lamp.id : 'All configured lamps';
  get('lamp-assumption').textContent = source + ' · ' + model;
  rows('ground-steps', hasRay ? [
    ['Down / up', lumens(lamp.downwardLm) + ' / ' + lumens(lamp.upwardLm) + ' lm'],
    ['Slant distance', Number(lamp.distanceM.toPrecision(4)) + ' m'],
    ['Intensity toward meter', number(lamp.intensityCd) + ' cd'],
    ['Incidence cosine', number(lamp.cosine)]
  ] : []);
  let formula = 'Direct lux assumes an open path. Street means include shadows and wall reflections.';
  if (hasRay && lamp.separationM > 0) {
    formula = number(lamp.intensityCd) + ' × ' + number(lamp.cosine) + ' / ' +
      Number((lamp.distanceM ** 2).toPrecision(4)) + ' ≈ ' + number(lamp.groundLux) + ' lx, without shadows.';
  } else if (hasRay) formula = 'The lamp is at or below the upward-facing meter.';
  else if (reading?.groundLux === null) formula = 'The meter coincides with a point lamp.';
  get('ground-formula').textContent = formula;
  const paths = reading?.pathsWm2sr;
  const showPaths = paths && Number.isFinite(reading.skyWm2sr);
  rows('sky-steps', showPaths ? [
    ['From uplight', number(paths.direct * 1e9)],
    ['Via ground', number(paths.ground * 1e9)],
    ['Via walls', number(paths.facade * 1e9)]
  ] : []);
  get('path-assumption').textContent = showPaths ?
    'Sky contributions in nW m⁻² sr⁻¹. Only saved surfaces reflect into this estimate.' : '';
}

export function showStellarCalculation(forecast) {
  const b = forecast.budget;
  get('stellar-calculation').hidden = !b;
  if (!b) return;
  const mag = value => value.toFixed(3) + ' mag';
  rows('stellar-steps', [
    ['Sky / assumed dark sky', number(b.skyRatio) + '×'],
    ['Zenith reference', mag(ZENITH_LIMIT_MAG)],
    ['Equipment gain', mag(b.gainMag)],
    ['Sky penalty', mag(b.skyLossMag)],
    ['Extra air loss', mag(b.airLossMag)],
    ['Stellar limit', mag(b.limitMag)],
    ['Limit minus target', mag(forecast.marginMag)]
  ]);
  get('stellar-note').textContent = 'Reference + gain − both losses. Within ±' + STELLAR_MARGIN_MAG +
    ' mag the comparison is borderline. This is an ideal point-source estimate.';
}
