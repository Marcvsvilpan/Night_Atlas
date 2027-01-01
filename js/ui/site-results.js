import { singleLampComparison } from './lamp-catalogue.js?v=95b15c103252';
import { isMountedSky } from '../model/surface-sky.js?v=95b15c103252';
import { PLANNER_SKY } from '../model/planner-physics.js?v=95b15c103252';
import { initSpotFinder } from './spot-finder.js?v=95b15c103252';
import { readScene, plannerResults } from '../model/installation.js?v=95b15c103252';
import { downloadScene, showLampCalculation } from './calculation.js?v=95b15c103252';

function formatShare(fraction) {
  if (fraction > 0 && fraction < .001) return '<0.1%';
  if (fraction > .999 && fraction < 1 - 1e-12) return '>99.9%';
  return Number((100 * fraction).toFixed(1)) + '%';
}

function formatDistance(metres) {
  return metres >= 1000 ? Number((metres / 1000).toPrecision(3)) + ' km' : Number(metres.toFixed(1)) + ' m';
}

export function initSiteResults(observing, activate, context, mapControls) {
  const get = id => document.getElementById(id);
  let scene = { skyModel: PLANNER_SKY, dim: 1, kind: 'hypothetical', source: 'User-placed fixtures.',
    unknowns: 'Assumed lamp beams and clear air. No independent field validation.', fixtures: [], surfaces: [] };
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
    get('predictions').hidden = !result || !scene.fixtures.length;
    if (get('predictions').hidden) return;
    const lamp = inspected && result?.contributions.find(c => c.id === inspected.id);
    const reading = inspected ? lamp : result;
    const sky = reading?.skyWm2sr;
    showMeasurement('sky-value', Number.isFinite(sky) ? sky * 1e9 : null, 'nW m⁻² sr⁻¹');
    const lux = reading?.groundLux;
    const scale = lux > 0 && lux < .001 ? 1e6 : lux > 0 && lux < .1 ? 1e3 : 1;
    showMeasurement('ground-value', Number.isFinite(lux) ? lux * scale : null,
      scale === 1e6 ? 'µlx' : scale === 1e3 ? 'mlx' : 'lx');
    const one = inspected ? lamp : result?.contributions.length === 1 ? result.contributions[0] : null;
    showLampCalculation(scene, reading, one);
    const comparison = isMountedSky(scene.skyModel) && singleLampComparison(scene, receiverSite, one);
    get('catalogue-comparison').hidden = !comparison;
    if (comparison) {
      const lx = v => Number(v.toPrecision(3));
      get('catalogue-lux').textContent = lx(comparison.median) + ' lx median';
      get('catalogue-spread').textContent = 'P10–P90 · ' +
        lx(comparison.low) + '–' + lx(comparison.high) + ' lx';
    }
    const scope = lamp ? formatDistance(lamp.horizontalDistanceM) : scene.fixtures.length > 1 ? 'All lamps' : '';
    get('prediction-scope').textContent = [scope, get('observing-target').selectedOptions[0].text].filter(Boolean).join(' · ');
    get('sky-share').textContent = scene.fixtures.length > 1 && lamp?.skyFraction != null ?
      'Sky share · ' + formatShare(lamp.skyFraction) : '';
  }
  function updateLighting() {
    const count = scene.fixtures.length;
    const calibrated = scene.fixtures.filter(lamp => lamp.directReference).length;
    const beams = !calibrated ? 'Cosine beam' : calibrated === count ? 'Uniform calibrated beam' : 'Cosine and calibrated beams';
    get('scene-model').textContent = scene.skyModel === PLANNER_SKY ?
      beams + ' · Rayleigh scattering at 555 nm' :
      'Earlier scene · original beam and scattering settings retained';
    const showShares = count > 1 && result?.skyWm2sr > 0;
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
  const finder = initSpotFinder(observing, mapControls);
  let lastInputs, lastPlanningInputs, lastNight;
  function updateResults() {
    const { site, target, score } = context();
    const inputs = JSON.stringify([scene, site, target, score, mapControls.useBuildings()]);
    if (inputs === lastInputs) return;
    const night = JSON.stringify([scene, { ...site, minute:undefined }, mapControls.useBuildings()]);
    if (lastNight !== night && !get('sky-view').open) get('observing-timeline').querySelector('.best-band')?.remove();
    lastNight = night;
    finder.update(scene, site, target);
    receiverSite = site;
    result = site ? plannerResults(scene, site, target, site.opticalDepth) : null;
    updateLighting();
    showPrediction();
    const planningInputs = JSON.stringify(score);
    if (planningInputs !== lastPlanningInputs) {
      lastPlanningInputs = planningInputs;
      get('planning-summary').textContent = score ? '' : 'Invalid UTC date';
      get('planning-conditions').replaceChildren(...(score?.conditions ?? []).map((c, i) => {
        const item = document.createElement('li');
        const state = c.passed === null ? 'unavailable' : c.passed ? 'met' : 'unmet';
        item.dataset.state = state;
        const status = document.createElement('strong');
        status.className = 'condition-status';
        status.textContent = { unavailable: 'Below 10°', met: 'Met', unmet: 'Not met' }[state];
        const threshold = document.createElement('span');
        threshold.textContent = i === 2 ? 'Moon down or ≥ 60° away' : c.label;
        const value = document.createElement('span');
        value.className = 'condition-value';
        value.textContent = c.value.replace('° altitude, ', '° alt · ').replace('° separation', '° apart');
        item.append(threshold, status, value);
        return item;
      }));
    }
    if (!site) {
      get('planning-summary').textContent = 'Select site';
      lastInputs = inputs;
      return;
    }
    observing.updateVisibility(site, result);
    get('sky-note').textContent = result.obstruction?.status === 'building_blocked' && Number.isFinite(result.skyWm2sr) ? 'Obstructed · foreground only' :
      target?.altitudeDeg < 10 ? 'Sky requires ≥ 10°' :
      result.reason || ((scene.geometry?.rectangles ?? scene.surfaces)?.length ? '' : 'Uplight only · no saved reflecting surfaces');
    lastInputs = inputs;
  }
  get('study-export').onclick = () => {
    try {
      const settings = observing.snapshot();
      if (!settings) throw new Error('Select site');
      updateResults();
      downloadScene({ scene, observing: settings, measuredBackgrounds }, 'night-atlas-scene.json');
      status('Scene exported');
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
      status(project.type === 'night-atlas-installation' ? 'Loaded · ' + project.active : 'Scene imported');
    } catch (error) { if (version === importVersion) status('Scene import failed. ' + error.message); }
  };
  activate(scene);
  updateResults();
  return { updateResults, inspect(lamp) { inspected = lamp; showPrediction(); } };
}
