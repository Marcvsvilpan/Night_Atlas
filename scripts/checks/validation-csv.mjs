// Independent field readings from docs/field/validation.csv.
const required = ['session_id', 'environment', 'role', 'unit', 'distance_m', 'predicted', 'measured'];
const quantities = new Set(['lx', 'mag/arcsec²']);
const environments = ['urban', 'park'];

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
  if (new Set(header).size !== header.length || required.some(key => !header.includes(key))) {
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
