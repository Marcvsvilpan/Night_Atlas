import { exportScene, readScene, sceneResults } from '../model/installation.js';
import { geometryForScene } from '../model/scene-geometry-adapters.js';
import { targetObstruction } from '../model/scene-geometry.js';

export function initSiteResults(observing, activate, context) {
  const get = id => document.getElementById(id);
  get('site-results').append(get('results-template').content.cloneNode(true));
  let scene = { dim: 1, kind: 'hypothetical', source: 'User-placed fixtures.',
    unknowns: 'Fixture specifications require independent verification.', fixtures: [], surfaces: [] };
  let measuredBackgrounds = { confirmed: false, report: null, inputs: { reference: '', comparison: '',
    referenceSkyRate: '', comparisonSkyRate: '', referenceExposureS: '', comparisonExposureS: '' } };
  const status = message => { get('study-status').textContent = message; };
  const format = value => Number.isFinite(value) ? Number(value.toPrecision(3)).toString() : 'Unavailable';
  let lastInputs, lastPlanningInputs;
  function updateResults() {
    const { site, target, score } = context();
    // Map camera, tile readiness and inspector changes do not alter the saved scene.
    const inputs = JSON.stringify([scene, site, target, score]);
    if (inputs === lastInputs) return;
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
        status.textContent = { unavailable: 'Unavailable', met: 'Met', unmet: 'Not met' }[state];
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
      get('sky-value').textContent = 'Unavailable';
      get('ground-value').textContent = 'Unavailable';
      get('sky-note').textContent = 'Specify an observing site and place the lamps to be modeled.';
      lastInputs = inputs;
      return;
    }
    const result = sceneResults(scene, site, target, site.opticalDepth);
    const geometry = geometryForScene(scene, site);
    observing.updateVisibility(site, result, direction => ({
      obstruction: targetObstruction(geometry, site, direction.altitudeDeg, direction.azimuthDeg)
    }));
    get('target-context').textContent = get('observing-target').selectedOptions[0].text + ' · ' + (target ? get('observing-clock').textContent : 'UTC date unavailable');
    get('sky-value').textContent = format(result.skyWm2sr);
    get('ground-value').textContent = format(result.groundLux);
    get('ground-label').textContent = scene.fixtures.length ? 'Ground beneath ' + scene.fixtures[0].id : 'Open ground';
    get('sky-note').textContent = result.reason || (scene.surfaces ? scene.surfaces.map(p => p.source).join(' ') : 'Legacy model of direct illumination only.');
    lastInputs = inputs;
  }
  get('study-methods').onclick = () => document.querySelector('[data-workspace="methods"]').click();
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
  activate(scene);
  updateResults();
  return { updateResults };
}
