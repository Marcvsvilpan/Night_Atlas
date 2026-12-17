// Average repeats at a station first, then weight sessions equally. Calibration stays separate.
const fields = ['session_id', 'environment', 'role', 'unit', 'distance_m', 'predicted', 'measured',
  'sigma', 'buildings', 'vegetation', 'surrounding_lighting'];
const quantities = new Map([['lx', 'Ground illuminance (lx)'], ['mag/arcsec²', 'Sky brightness (mag/arcsec²)']]);
const environments = ['urban', 'park'];
const label = name => name[0].toUpperCase() + name.slice(1).replaceAll('_', ' ');

function splitRow(line, number) {
  const values = [];
  const token = /(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/y;
  do {
    const match = token.exec(line);
    if (!match) throw new Error('Check CSV quoting on line ' + number + '. Use one line per record.');
    values.push((match[1] ?? match[2]).replaceAll('""', '"').trim());
    if (!match[3]) return values;
  } while (true);
}

export function parseValidation(text) {
  const lines = text.trim().split(/\r?\n/);
  const header = splitRow(lines.shift(), 1);
  if (new Set(header).size !== header.length || fields.slice(0, 7).some(key => !header.includes(key))) {
    throw new Error('Use the column names from the CSV template.');
  }
  const sessions = new Map(), pairs = new Set(), stations = new Map(), rows = [];
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const fail = message => { throw new Error('Line ' + (index + 2) + '. ' + message); };
    const cells = splitRow(line, index + 2);
    if (cells.length !== header.length) fail('Check the number of columns.');
    const row = Object.fromEntries(header.map((key, i) => [key, cells[i]]));
    const id = row.session_id;
    row.environment = row.environment.toLowerCase();
    row.role = row.role.toLowerCase();
    if (!id || !environments.includes(row.environment)) fail('Enter a session ID and urban or park.');
    if (!['calibration', 'validation'].includes(row.role)) fail('Use calibration or validation.');
    if (!quantities.has(row.unit)) fail('Use lx or mag/arcsec².');
    const group = row.environment;
    if (sessions.has(id) && sessions.get(id) !== group) fail('Keep each session in one environment.');
    sessions.set(id, group);
    for (const field of ['distance_m', 'predicted', 'measured', 'sigma']) {
      if (field === 'sigma' && !row.sigma) { row.sigma = null; continue; }
      const value = Number(row[field]);
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(row[field]) || !Number.isFinite(value ** 2) ||
          (field === 'sigma' ? value <= 0 : (field === 'distance_m' || row.unit === 'lx') && value < 0)) {
        fail('Check ' + field + '.');
      }
      row[field] = value;
    }
    row.position_id ||= String(row.distance_m);
    row.repeat ||= '1';
    const station = JSON.stringify([id, row.unit, row.position_id]);
    const key = JSON.stringify([station, row.repeat]);
    if (pairs.has(key)) fail('Duplicate station and repeat. Add position_id for different bearings or repeat for repeated readings.');
    pairs.add(key);
    const signature = JSON.stringify([row.role, row.distance_m, row.predicted]);
    if (stations.has(station) && stations.get(station) !== signature) {
      fail('Use one role, distance and frozen prediction per station.');
    }
    stations.set(station, signature);
    row.error = row.predicted - row.measured;
    rows.push(row);
  }
  if (!rows.some(r => r.role === 'validation')) throw new Error('Add independent validation rows before comparing predictions.');
  return rows;
}

export function compare(rows, unit) {
  return environments.map(environment => {
    const sample = rows.filter(r => r.role === 'validation' && r.unit === unit && r.environment === environment);
    const sessions = new Map();
    for (const row of sample) {
      if (!sessions.has(row.session_id)) sessions.set(row.session_id, new Map());
      const stations = sessions.get(row.session_id);
      if (!stations.has(row.position_id)) stations.set(row.position_id, []);
      stations.get(row.position_id).push(row.error);
    }
    const average = xs => xs.reduce((a,b) => a + b / xs.length, 0);
    const values = Array.from(sessions.values(), stations => Array.from(stations.values(), average));
    const n = values.length;
    const mean = fn => average(values.map(group => average(group.map(fn))));
    const sorted = values.map(average).sort((a,b) => a-b);
    const quantile = p => {
      const i = (n - 1) * p, lo = Math.floor(i);
      return sorted[lo] + (i - lo) * (sorted[Math.ceil(i)] - sorted[lo]);
    };
    return { environment, sample, n, scores: n ? [mean(Math.abs), Math.sqrt(mean(x => x * x)), mean(x => x),
      quantile(.25), quantile(.5), quantile(.75)] : null };
  });
}

const fmt = x => x == null ? '—' : String(Number(x.toPrecision(4)));
function node(tag, value) {
  const el = document.createElement(tag);
  if (value !== undefined) el.textContent = value;
  return el;
}
function table(headers, rows, title) {
  const wrap = node('div');
  wrap.className = 'validation-table';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', title);
  const grid = node('table');
  for (const [i, values] of [headers, ...rows].entries()) {
    const row = grid.insertRow();
    values.forEach((value, j) => {
      const cell = node(i && j ? 'td' : 'th', value);
      if (!i || !j) cell.scope = i ? 'row' : 'col';
      row.append(cell);
    });
  }
  wrap.append(grid);
  return wrap;
}

function plot(sample, distance, unit) {
  const fig = node('figure');
  const title = distance ? 'Error by distance' : 'Predicted vs measured';
  fig.append(node('figcaption', title));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 360 245');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', title + '. Values in the paired readings table.');
  function add(tag, props, text) {
    const el = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
    if (text) el.textContent = text;
    svg.append(el);
    return el;
  }
  const values = sample.flatMap(r => [r.measured, r.predicted]);
  const low = unit === 'lx' ? 0 : Math.min(...values);
  const high = Math.max(...values);
  const x0 = distance ? 0 : low;
  const x1 = distance ? Math.max(...sample.map(r => r.distance_m)) || 1 : high === low ? low + 1 : high;
  const limit = Math.max(...sample.map(r => Math.abs(r.error))) || 1;
  const y0 = distance ? -limit : x0, y1 = distance ? limit : x1;
  const x = v => 68 + (v - x0) / (x1 - x0) * 260;
  const y = v => 190 - (v - y0) / (y1 - y0) * 160;
  for (const t of [0, .5, 1]) {
    const a = x0 + t * (x1 - x0), b = y0 + t * (y1 - y0);
    add('line', {x1:68, x2:328, y1:y(b), y2:y(b), stroke:'var(--line)'});
    add('text', {x:x(a), y:209, 'text-anchor':'middle'}, fmt(a));
    add('text', {x:60, y:y(b)+4, 'text-anchor':'end'}, fmt(b));
  }
  add('text', {x:68, y:17}, (distance ? 'Error' : 'Predicted') + ' (' + unit + ')');
  add('text', {x:198, y:235, 'text-anchor':'middle'}, distance ? 'Distance (m)' : 'Measured (' + unit + ')');
  add('line', {x1:68, x2:328, y1:y(distance ? 0 : y0), y2:y(distance ? 0 : y1), stroke:'var(--secondary)', 'stroke-dasharray':'4 4'});
  for (const r of sample) {
    const cx = x(distance ? r.distance_m : r.measured), cy = y(distance ? r.error : r.predicted);
    const shape = r.environment === 'urban' ? add('circle', {cx, cy, r:4, fill:'var(--accent)'}) :
      add('rect', {x:cx-3, y:cy-3, width:6, height:6, fill:'var(--positive)'});
    const tip = document.createElementNS(svg.namespaceURI, 'title');
    tip.textContent = r.session_id + ' · ' + r.environment + ' · error ' + fmt(r.error) + ' ' + unit;
    shape.append(tip);
  }
  fig.append(svg);
  return fig;
}

function initComparison() {
  const sample=document.getElementById('path-sample');
  if (!sample) return;
  const radius=document.getElementById('path-radius');
  const chart=document.getElementById('path-plot');
  function render() {
    const data=JSON.parse(sample.value)[radius.value];
    const head=node('div');
    head.append(node('span','Gap'),node('span','Matched'),node('span','Averaged'));
    chart.replaceChildren(head);
    for(const [gap,a,b] of data) {
      const row=node('div');
      row.append(node('span',gap+' m'));
      for(const value of [a,b]) {
        const cell=node('span',value.toFixed(2)+'%');
        const bar=node('i');
        bar.style.width=(100*value/110)+'%';
        cell.append(bar);
        row.append(cell);
      }
      chart.append(row);
    }
    document.getElementById('path-svg').href='research/v1/comparison-'+radius.value+'.svg';
  }
  radius.onchange=sample.onchange=render;
  render();
}

export function initValidation() {
  initComparison();
  const get = name => document.getElementById('validation-' + name);
  const input = get('file'), output = get('output'), select = get('unit'), status = get('status');
  const clear = document.getElementById('clear-validation');
  let rows = [], version = 0;
  function reset() {
    version++;
    rows = [];
    get('results').replaceChildren();
    select.replaceChildren();
    input.value = '';
    input.removeAttribute('aria-invalid');
    output.hidden = clear.hidden = true;
    status.textContent = '';
  }
  function render() {
    const unit = select.value;
    const groups = compare(rows, unit);
    const sample = groups.flatMap(g => g.sample);
    const results = get('results');
    const plots = node('div');
    plots.className = 'field-plots';
    plots.append(plot(sample, false, unit), plot(sample, true, unit));
    const details = node('details');
    details.className = 'field-guide';
    details.append(node('summary', 'Paired readings and measurement uncertainty'),
      table(['Session', 'Station', 'Repeat', 'Environment', 'Distance (m)', 'Predicted', 'Measured', 'Error', 'σ', ...fields.slice(8).map(label)],
        sample.map(r => [r.session_id, r.position_id, r.repeat, label(r.environment), ...[r.distance_m,r.predicted,r.measured,r.error,r.sigma].map(fmt),
          ...fields.slice(8).map(k => r[k] || '—')]), 'Paired readings'));
    const key = node('p');
    key.className = 'plot-key';
    key.append(node('span', '● Urban'), node('span', '■ Park'), node('span', '– – Perfect agreement'));
    const metrics = ['MAE', 'RMSE', 'Bias', '25th percentile', 'Median error', '75th percentile'];
    results.replaceChildren(node('h3', 'Validation errors (' + unit + ')'),
      table(['Metric', 'Urban', 'Park'], [['Sessions', ...groups.map(g => g.n)],
        ...metrics.map((name, i) => [name, ...groups.map(g => fmt(g.scores?.[i]))])], 'Error statistics'),
      node('p', 'Error equals predicted minus measured. Bias is the mean error. Repeats are averaged by station. Sessions receive equal weight. Quartiles describe session biases.' +
        (unit === 'lx' ? '' : ' Positive errors indicate a darker prediction.')),
      key, plots, details);
  }
  select.onchange = render;
  clear.onclick = () => { reset(); input.focus(); };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    reset();
    const id = version;
    try {
      if (file.size > 2000000) throw new Error('Choose a CSV smaller than 2 MB.');
      const text = await file.text();
      if (id !== version) return;
      rows = parseValidation(text);
      const validation = rows.filter(r => r.role === 'validation');
      if (validation.length > 5000) throw new Error('Use up to 5,000 validation rows per file.');
      for (const [unit, name] of quantities) {
        if (validation.some(r => r.unit === unit)) select.append(new Option(name, unit));
      }
      render();
      status.textContent = validation.length + ' validation rows · ' + (rows.length - validation.length) + ' calibration rows excluded';
      output.hidden = clear.hidden = false;
    } catch (error) {
      reset();
      input.setAttribute('aria-invalid', 'true');
      status.textContent = error.message;
    }
  };
}
