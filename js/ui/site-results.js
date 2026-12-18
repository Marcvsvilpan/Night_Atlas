import { singleLampComparison } from '../../research/ground-fallback/estimate.js';
import { MOUNTED_SKY } from '../model/surface-sky.js';
import { initAnalysis } from './analysis.js';
import { exportScene, readScene, sceneResults } from '../model/installation.js';

function formatShare(fraction) {
  if (fraction > 0 && fraction < .001) return '<0.1%';
  if (fraction > .999 && fraction < 1 - 1e-12) return '>99.9%';
  return Number((100 * fraction).toFixed(1)) + '%';
}

function formatDistance(metres) {
  return metres >= 1000 ? Number((metres / 1000).toPrecision(3)) + ' km' : Number(metres.toFixed(1)) + ' m';
}

export function initSiteResults(observing, activate, context) {
  const get = id => document.getElementById(id);
  get('site-results').append(get('results-template').content.cloneNode(true));
  let scene = { skyModel:MOUNTED_SKY, dim: 1, kind: 'hypothetical', source: 'User-placed fixtures.',
    unknowns: 'The model uses the fixture settings supplied for this scene.', fixtures: [], surfaces: [] };
  let measuredBackgrounds = { confirmed: false, report: null, inputs: { reference: '', comparison: '',
    referenceSkyRate: '', comparisonSkyRate: '', referenceExposureS: '', comparisonExposureS: '' } };
  const status = message => { get('study-status').textContent = message; };
  function showMeasurement(id, value, unit) {
    const element = get(id);
    const available = Number.isFinite(value);
    const number = available ? Number(value.toPrecision(3)).toString() : '—';
    const suffix = document.createElement('span');
    suffix.textContent = unit;
    element.replaceChildren(number + ' ', suffix);
  }
  let result, inspected, receiverSite;
  function showPrediction() {
    const lamp = inspected && result?.contributions.find(c => c.id === inspected.id);
    const reading = inspected ? lamp : result;
    showMeasurement('sky-value', reading?.skyWm2sr, 'W m⁻² sr⁻¹');
    showMeasurement('ground-value', reading?.groundLux, 'lx');
    const one = inspected ? lamp : result?.contributions.length === 1 ? result.contributions[0] : null;
    const comparison = scene.skyModel === MOUNTED_SKY && singleLampComparison(scene, receiverSite, one);
    get('catalogue-comparison').hidden = !comparison;
    if (comparison) {
      const lx = v => Number(v.toPrecision(3));
      get('catalogue-lux').textContent = lx(comparison.median) + ' lx median';
      get('catalogue-spread').textContent = 'Catalogue spread (10th–90th percentile) ' +
        lx(comparison.low) + '–' + lx(comparison.high) + ' lx. The range reflects variation across products and directions.';
    }
    get('prediction-scope').textContent = lamp ? 'This lamp · ' + formatDistance(lamp.horizontalDistanceM) + ' from observer' :
      result && scene.fixtures.length ? 'All lamps' : '';
    get('sky-share').textContent = lamp?.skyFraction != null ?
      formatShare(lamp.skyFraction) + ' of sky radiance from lamps' : '';
  }
  function updateLighting() {
    const count = scene.fixtures.length;
    const showShares = result?.skyWm2sr > 0;
    get('lamp-share-label').hidden = !showShares;
    get('scene-controls').hidden = count === 0;
    get('lamp-count').textContent = count + (count === 1 ? ' lamp' : ' lamps');
    const list = get('lamp-list');
    for (const [i, lamp] of scene.fixtures.entries()) {
      let button = list.children[i];
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));
        list.append(button);
      }
      button.dataset.lamp = lamp.id;
      button.firstChild.textContent = lamp.id;
      const specs = button.children[1];
      specs.textContent = lamp.enabled === false || lamp.dim === 0 ? 'Off' :
        (lamp.directReference ? 'Calibrated' : lamp.wattage + ' W') + ' · ' + lamp.heightM + ' m' + (lamp.dim < 1 ? ' · ' + Math.round(lamp.dim * 100) + '%' : '');
      const share = showShares ? formatShare(result.contributions[i].skyFraction) : '';
      button.lastChild.textContent = share;
      button.lastChild.hidden = !showShares;
      button.setAttribute('aria-label', 'Edit ' + lamp.id + ', ' + specs.textContent +
        (share ? ', ' + share + ' of sky radiance from lamps' : ''));
    }
    while (list.children.length > count) list.lastChild.remove();
  }
  let lastInputs, lastPlanningInputs;
  function updateResults() {
    const { site, target, score } = context();
    const inputs = JSON.stringify([scene, site, target, score]);
    if (inputs === lastInputs) return;
    receiverSite = site;
    result = site ? sceneResults(scene, site, target, site.opticalDepth) : null;
    updateLighting();
    showPrediction();
    const planningInputs = JSON.stringify(score);
    if (planningInputs !== lastPlanningInputs) {
      lastPlanningInputs = planningInputs;
      get('planning-summary').textContent = score ? 'Planning criteria are evaluated independently and do not form a combined visibility score.' : 'Select a valid UTC date.';
      get('planning-conditions').replaceChildren(...(score?.conditions ?? []).map(c => {
        const item = document.createElement('li');
        const state = c.passed === null ? 'unavailable' : c.passed ? 'met' : 'unmet';
        item.dataset.state = state;
        const status = document.createElement('strong');
        status.className = 'condition-status';
        status.textContent = { unavailable: 'Below 10°', met: 'Met', unmet: 'Not met' }[state];
        const threshold = document.createElement('span');
        threshold.textContent = c.label;
        const value = document.createElement('span');
        value.className = 'condition-value';
        value.textContent = c.value;
        item.append(threshold, status, value);
        return item;
      }));
    }
    if (!site) {
      get('planning-summary').textContent = 'Select a site to evaluate observing conditions.';
      get('target-context').textContent = 'No observing site selected.';
      get('sky-note').textContent = 'Specify an observing site and place the lamps to be modeled.';
      lastInputs = inputs;
      return;
    }
    observing.updateVisibility(site, result);
    const hasLamps = scene.fixtures.length > 0;
    get('target-context').textContent = hasLamps ? 'Sky toward ' + get('observing-target').selectedOptions[0].text + ' · ' +
      (target ? get('observing-time').getAttribute('aria-valuetext') : 'Choose a UTC date') : '';
    get('sky-note').textContent = !hasLamps ? 'Place a lamp on the map to see its contribution.' :
      result.reason || (!scene.surfaces && !scene.geometry ? 'Legacy scene with direct light only.' : '');
    lastInputs = inputs;
  }
  get('study-export').onclick = () => {
    try {
      const settings = observing.snapshot();
      if (!settings) throw new Error('Specify an observing site before exporting the scene.');
      updateResults();
      const data = exportScene({ scene, observing: settings, measuredBackgrounds });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'night-atlas-scene.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      status('The observing site and configured lamps have been exported.');
    } catch (error) { status(error.message); }
  };
  let importVersion = 0;
  get('study-import').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const version = ++importVersion;
    e.target.value = '';
    try {
      const project = JSON.parse(await file.text());
      if (version !== importVersion) return;
      const saved = readScene(project);
      scene = saved.scene;
      measuredBackgrounds = saved.measuredBackgrounds;
      observing.restore(saved.observing);
      activate(scene);
      updateResults();
      status(project.type === 'night-atlas-installation' ? 'Loaded lamps from the saved ' + project.active + ' state.' : 'The scene has been imported and results recalculated.');
    } catch (error) { if (version === importVersion) status('Scene import failed. ' + error.message); }
  };
  initAnalysis(() => ({scene,site:observing.snapshot()}));
  activate(scene);
  updateResults();
  return { updateResults, inspect(lamp) { inspected = lamp; showPrediction(); } };
}
