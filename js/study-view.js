import { ARM_NAMES, STUDY_VERSION, nearNadirLm, studyCsv } from './study.js';
import { syntheticCorridor } from './study-example.js';
import { luxColor, luxCssColor, luxGradient } from './lux-palette.js';

const labels = { flat: 'Flat', occlusion: '3D occlusion', reflection: '3D + reflection',
  net: 'Net change', occlusionDelta: 'Occlusion change', reflectedAddition: 'Reflected addition' };
const format = (value, digits = 2) => value == null ? '—' : Number(value).toLocaleString('en', { maximumFractionDigits: digits });

// Loaded batch files may use other elevation edges; show a dash instead of failing the table.
function optionalNearNadirLm(outcome) {
  try { return nearNadirLm(outcome); } catch { return null; }
}

function table(headers, rows) {
  const grid = document.createElement('table');
  grid.className = 'data-table';
  const head = grid.createTHead().insertRow();
  for (const header of headers) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = header;
    head.append(cell);
  }
  const body = grid.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = row[0];
    tr.append(label);
    for (const value of row.slice(1)) tr.insertCell().textContent = value;
  }
  return grid;
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function deltaColor(delta, scale) {
  const strength = Math.min(1, Math.abs(delta) / scale);
  return 'hsl(' + (delta < 0 ? 213 : 26) + ' ' + (strength * 85) + '% ' + (18 + strength * 46) + '%)';
}

function renderProjectArtifact(view, artifact) {
  const title = view.querySelector('#study-project-title');
  const note = view.querySelector('#study-project-note');
  const results = view.querySelector('#study-project-table');
  const mapCard = view.querySelector('#study-project-map-card');
  mapCard.hidden = true;
  if (artifact.version !== 1) throw new Error('This project report version is unsupported.');
  if (artifact.type === 'night-atlas-validation') {
    const { metrics, counts, arm, residuals } = artifact;
    if (artifact.units !== 'lx' || !Object.hasOwn(ARM_NAMES, arm) ||
        ![metrics?.biasLx, metrics?.maeLx, metrics?.rmseLx].every(Number.isFinite) ||
        !Number.isInteger(counts?.eval) || counts.eval < 1 || !Number.isInteger(counts.tune) || counts.tune < 0 ||
        !Array.isArray(residuals) || residuals.length !== counts.eval || !residuals.every(point =>
          typeof point?.siteId === 'string' && [point.observedLx, point.predictedLx, point.residualLx].every(Number.isFinite))) {
      throw new Error('Choose a valid validation.json exported by Night Atlas.');
    }
    title.textContent = 'Ground illuminance validation';
    note.textContent = ARM_NAMES[arm] + ' · ' + counts.eval + ' evaluation readings · ' + counts.tune +
      ' tune readings excluded · residual = predicted − observed';
    results.replaceChildren(
      table(['Bias (lx)', 'MAE (lx)', 'RMSE (lx)'], [[format(metrics.biasLx, 3), format(metrics.maeLx, 3), format(metrics.rmseLx, 3)]]),
      table(['Site', 'Observed (lx)', 'Predicted (lx)', 'Residual (lx)'], residuals.map(point =>
        [point.siteId, format(point.observedLx, 3), format(point.predictedLx, 3), format(point.residualLx, 3)]))
    );
    return;
  }

  const { grid, cells, outcomes } = artifact;
  const metrics = [['Mean vegetation illuminance (lx)', 'meanVegetationLx'],
    ['Upward flux (lm)', 'upwardLm'], ['0–15° elevation (lm)', 'lowElevationLm'], ['0–15° off nadir (lm)', 'nearNadirLm']];
  const columns = ['baseline', 'alternative', 'delta'];
  if (!Number.isInteger(grid?.width) || !Number.isInteger(grid.height) || grid.width < 1 || grid.height < 1 ||
      grid.width > 16384 || grid.height > 16384 || grid.width * grid.height > 100000 ||
      !Array.isArray(cells) || cells.length !== grid.width * grid.height || !cells.every((cell, i) =>
        cell?.row === Math.floor(i / grid.width) && cell.col === i % grid.width && Number.isFinite(cell.deltaLx?.reflection)) ||
      !Object.keys(ARM_NAMES).every(arm => columns.every(column => metrics.every(([, key]) =>
        Number.isFinite(outcomes?.[arm]?.[column]?.[key]))))) {
    throw new Error('Choose a valid comparison.json exported by Night Atlas.');
  }
  title.textContent = 'Scenario comparison';
  note.textContent = artifact.baselineId + ' → ' + artifact.alternativeId +
    ' · Δ = alternative − baseline · upward flux is simulated';
  results.replaceChildren(table(['Arm', 'Metric', 'Baseline', 'Alternative', 'Δ'], Object.entries(ARM_NAMES).flatMap(([arm, label]) =>
    metrics.map(([metric, key]) => [label, metric, ...columns.map(column => format(outcomes[arm][column][key], 4))]))));
  const canvas = view.querySelector('#study-project-map');
  canvas.width = grid.width;
  canvas.height = grid.height;
  const ctx = canvas.getContext('2d');
  const scale = cells.reduce((max, cell) => Math.max(max, Math.abs(cell.deltaLx.reflection)), 0.01);
  for (const cell of cells) {
    ctx.fillStyle = deltaColor(cell.deltaLx.reflection, scale);
    ctx.fillRect(cell.col, grid.height - cell.row - 1, 1, 1);
  }
  view.querySelector('#study-project-map-key').textContent =
    '3D with reflection · Blue is less light, orange is more · ±' + format(scale, 3) + ' lx';
  mapCard.hidden = false;
}

function paint(canvas, result, layer, threshold) {
  const { width, height } = result.grid;
  canvas.width = width;
  canvas.height = height;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d');
  for (const cell of result.cells) {
    const { row, col, vegetatedM2, lux, differenceLux } = cell;
    if (!vegetatedM2) {
      ctx.fillStyle = '#26282b';
    } else if (layer === 'net' || layer === 'occlusionDelta' || layer === 'reflectedAddition') {
      const delta = differenceLux[layer === 'occlusionDelta' ? 'occlusion' : layer];
      ctx.fillStyle = deltaColor(delta, Math.max(threshold, 0.1));
    } else {
      ctx.fillStyle = luxCssColor(luxColor(lux[layer]));
    }
    ctx.fillRect(col, height - row - 1, 1, 1);
  }
}

export function initStudyView() {
  const panel = document.getElementById('view-study');
  const run = panel.querySelector('#study-run');
  const seasonalRun = panel.querySelector('#study-run-seasonal');
  const seasonalResults = panel.querySelector('#study-seasonal');
  const input = panel.querySelector('#study-file');
  const status = panel.querySelector('#study-status');
  const layerGroup = panel.querySelector('#study-layer');
  const thresholds = panel.querySelector('#study-threshold');
  const content = panel.querySelector('#study-content');
  const projectReport = panel.querySelector('#study-project-report');
  const canvas = panel.querySelector('#study-ground-map');
  const luxKey = panel.querySelector('#study-lux-key');
  luxKey.querySelector('.lux-gradient').style.backgroundImage = luxGradient;
  let result;
  let worker;
  let generation = 0;
  let activeLayer;
  const layerButtons = Object.entries(labels).map(([value, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'seg-btn';
    button.dataset.layer = value;
    button.textContent = label;
    button.addEventListener('click', () => {
      selectLayer(value);
      renderMap();
    });
    layerGroup.append(button);
    return button;
  });
  selectLayer('net');

  function selectLayer(value) {
    activeLayer = value;
    for (const button of layerButtons) button.setAttribute('aria-pressed', String(button.dataset.layer === value));
  }

  function renderMap() {
    const value = Number(thresholds.value);
    paint(canvas, result, activeLayer, value);
    const delta = !Object.hasOwn(ARM_NAMES, activeLayer);
    luxKey.hidden = delta;
    panel.querySelector('#study-legend').textContent = delta ?
      'Vegetated cells only. Blue shows less light and orange shows more. Colors saturate at ±' + format(Math.max(value, 0.1)) + ' lx.' :
      'Vegetated cells only. The fixed lux scale is independent of the selected threshold.';
  }

  function render() {
    if (!result) return;
    const value = Number(thresholds.value);
    const item = result.ground.thresholds.find(entry => entry.lux === value);
    renderMap();
    const pair = (flat, reflection, digits) => format(flat, digits) + ' → ' + format(reflection, digits);
    panel.querySelector('#study-metric-lux').textContent = pair(result.ground.meanLux.flat, result.ground.meanLux.reflection, 3);
    panel.querySelector('#study-metric-flux').textContent = pair(result.upward.flat.lowAngleLm, result.upward.reflection.lowAngleLm, 1);
    const oneLux = result.ground.thresholds.find(entry => entry.lux === 1);
    const area = panel.querySelector('#study-metric-area');
    area.textContent = oneLux ? format(oneLux.litToDarkM2, 1) : '—';
    area.title = oneLux ? '' : 'This batch result has no 1 lx threshold.';
    panel.querySelector('#study-summary').replaceChildren(table(
      ['Arm', 'Mean vegetation lux', 'Above threshold', 'Largest dark patch on receiver grid (m²)', 'Upward lm', 'Emitted flux escaping', '0–15° elevation (lm)', '0–15° off nadir (lm)', '60–90° elevation (lm)'],
      Object.entries(ARM_NAMES).map(([arm, name]) => {
        const area = item.areas[arm];
        const sky = result.upward[arm];
        return [name, format(result.ground.meanLux[arm]), format(area.aboveM2, 1) + ' m² (' + format(100 * area.aboveFraction, 1) + '%)',
          format(area.largestM2, 1), format(sky.upwardLm, 1), sky.fractionOfEmitted === null ? '—' : format(sky.fractionOfEmitted * 100) + '%',
          format(sky.lowAngleLm, 1), format(optionalNearNadirLm(sky), 1),
          format(sky.nearZenithLm, 1)];
      })
    ));
    panel.querySelector('#study-transition').textContent = 'Flat to 3D with reflection at ' + format(value) + ' lx. ' +
      format(item.litToDarkM2, 1) + ' m² crossed below the threshold and ' + format(item.darkToLitM2, 1) + ' m² crossed above it.';
    panel.querySelector('#study-angular').replaceChildren(table(
      ['Elevation above horizon', ...Object.values(ARM_NAMES)],
      result.upward.flat.bins.map((bin, index) => [bin.minDeg + '–' + bin.maxDeg + '°',
        ...Object.keys(ARM_NAMES).map(arm => format(result.upward[arm].bins[index].upwardLm, 1) + ' lm')])
    ));
  }

  function setRunning(running) {
    run.disabled = seasonalRun.disabled = running;
  }

  function start(scene, seasonal = false) {
    content.hidden = true;
    seasonalResults.hidden = true;
    projectReport.hidden = true;
    setRunning(true);
    status.textContent = seasonal ? 'Comparing bare asphalt and winter snow…' : 'Computing paired ground and angular results…';
    worker?.terminate();
    try {
      worker = new Worker(new URL('./study-worker.js', import.meta.url), { type: 'module' });
    } catch {
      setRunning(false);
      status.textContent = 'The study worker could not start. Serve the site over HTTP or load batch results.';
      return;
    }
    function finish() {
      setRunning(false);
      worker.terminate();
      worker = null;
    }
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error) {
        status.textContent = data.error;
        return;
      }
      if (seasonal) {
        const rows = data.surfaces.flatMap(surface => Object.entries(ARM_NAMES).map(([arm, name]) => {
          const result = surface.arms[arm];
          return [surface.label + ' (' + surface.reflectance.toFixed(2) + ')', name,
            format(result.meanVegetationLux, 6), format(result.lowAngleLm, 3), format(result.nearNadirLm, 3)];
        }));
        panel.querySelector('#study-seasonal-summary').replaceChildren(table(
          ['Ground cover', 'Arm', 'Mean vegetation lux', '0–15° elevation (lm)', '0–15° off nadir (lm)'], rows));
        seasonalResults.hidden = false;
        status.textContent = 'Seasonal comparison complete. Lamps, buildings, and solver settings were held constant.';
        return;
      }
      result = data.result;
      thresholds.replaceChildren(...result.ground.thresholds.map(({ lux }) => new Option(lux + ' lx', lux)));
      if (result.ground.thresholds.some(t => t.lux === 1)) thresholds.value = 1;
      selectLayer('net');
      content.hidden = false;
      status.textContent = result.manifest.scene.id + ' · solver v' + result.manifest.version + ' · ' + result.manifest.scene.kind + ' inputs · ' +
        format(result.ground.vegetationM2, 1) + ' m² within the receiver mask. Thresholds describe modeled exposure.';
      render();
    };
    worker.onerror = event => {
      finish();
      status.textContent = event.message || 'Study worker failed to load.';
    };
    worker.postMessage({ scene, seasonal });
  }

  run.addEventListener('click', () => {
    generation++;
    input.value = '';
    start(syntheticCorridor());
  });
  seasonalRun.addEventListener('click', () => {
    generation++;
    input.value = '';
    start(syntheticCorridor(), true);
  });
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const ticket = ++generation;
    try {
      const imported = JSON.parse(await file.text());
      if (ticket !== generation) return;
      if (['night-atlas-validation', 'night-atlas-comparison'].includes(imported?.type)) {
        renderProjectArtifact(projectReport, imported);
        worker?.terminate();
        worker = null;
        setRunning(false);
        content.hidden = seasonalResults.hidden = true;
        projectReport.hidden = false;
        status.textContent = '';
        return;
      }
      if ([1, STUDY_VERSION].includes(imported.manifest?.version) && imported.manifest.scene && Array.isArray(imported.cells) &&
          Array.isArray(imported.ground?.thresholds) && imported.ground.thresholds.length > 0 &&
          Number.isInteger(imported.grid?.width) && Number.isInteger(imported.grid?.height) &&
          imported.grid.width > 0 && imported.grid.height > 0 &&
          imported.grid.width * imported.grid.height === imported.cells.length &&
          Object.keys(ARM_NAMES).every(arm => Array.isArray(imported.upward?.[arm]?.bins))) {
        worker?.terminate();
        worker = null;
        setRunning(false);
        seasonalResults.hidden = projectReport.hidden = true;
        result = imported;
        thresholds.replaceChildren(...result.ground.thresholds.map(({ lux }) => new Option(lux + ' lx', lux)));
        if (result.ground.thresholds.some(t => t.lux === 1)) thresholds.value = 1;
        selectLayer('net');
        render();
        content.hidden = false;
        const legacy = result.manifest.version === 1 ? ' Version 1 predates the candela sampling correction.' : '';
        status.textContent = result.manifest.scene.id + ' · loaded batch results · solver v' + result.manifest.version + ' · ' +
          result.manifest.scene.kind + ' inputs.' + legacy;
      } else {
        throw new Error('Choose study.json, validation.json, or comparison.json exported by Night Atlas.');
      }
    } catch (error) {
      if (ticket === generation) {
        content.hidden = projectReport.hidden = seasonalResults.hidden = true;
        status.textContent = error.message;
      }
    }
  });
  thresholds.addEventListener('change', render);
  panel.querySelector('#study-json').addEventListener('click', () => download('study.json', JSON.stringify(result, null, 2), 'application/json'));
  for (const kind of ['ground', 'angular']) {
    panel.querySelector('#study-' + kind + '-csv').addEventListener('click', () => download(kind + '.csv', studyCsv(result)[kind], 'text/csv'));
  }
}
