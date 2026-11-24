import { readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';

export function problem(code, message, path, action, item) {
  return Object.assign(new Error(message), { diagnostic: { code, message, path, item, action } });
}

export function diagnostic(error) {
  return error.diagnostic ?? { code: 'INVALID_INPUT', message: error.message, action: 'Check the input and the CLI usage.' };
}

export async function command(run) {
  try { await run(); } catch (error) {
    process.stderr.write(JSON.stringify(diagnostic(error)) + '\n');
    process.exitCode = 1;
  }
}

export function args(usage, keys, required = [], flags = []) {
  const { values } = parseArgs({ options: Object.fromEntries([
    ...keys.map(key => [key, { type: 'string' }]),
    ...flags.map(key => [key, { type: 'boolean' }]),
    ['help', { type: 'boolean' }]
  ]) });
  if (values.help) {
    console.log(usage);
    return null;
  }
  for (const key of required) if (!values[key]) throw problem('ARGUMENT', 'Missing --' + key, '--' + key, usage);
  return values;
}

export async function readInput(path, parser = value => value) {
  try { return parser(await readFile(path, 'utf8')); } catch (error) {
    if (error.diagnostic) throw error;
    throw problem('INPUT', error.message, path, 'Check that the file exists and has the documented format.');
  }
}

export const json = path => readInput(path, JSON.parse);
export const pretty = value => JSON.stringify(value, null, 2) + '\n';

export async function atomicWrite(dir, name, content) {
  await mkdir(dir, { recursive: true });
  const path = resolve(dir, name);
  const temporary = path + '.' + process.pid + '.tmp';
  try {
    await writeFile(temporary, content, { flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

export function projectPath(root, name) {
  if (typeof name !== 'string' || !name.trim() || isAbsolute(name)) throw new Error('Expected a relative project path.');
  const path = resolve(root, name);
  const rel = relative(root, path);
  if (!rel || rel === '..' || rel.startsWith('../') || rel.startsWith('..\\')) throw new Error('Project paths must stay inside the project directory.');
  return path;
}

export function parseCsv(text, required) {
  const records = [];
  let row = [], field = '', quoted = false, closed = false;
  const pushField = () => { row.push(field); field = ''; closed = false; };
  const pushRow = () => { pushField(); records.push(row); row = []; };
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === ',') pushField();
    else if (char === '\n') pushRow();
    else if (char === '"' && !field && !closed) quoted = true;
    else if (char === '"' || closed) throw new Error('Unexpected character in quoted CSV field.');
    else field += char;
  }
  if (quoted) throw new Error('Unterminated quoted CSV field.');
  if (row.length || field || closed) pushRow();
  const header = records.shift()?.map(key => key.trim()) ?? [];
  if (new Set(header).size !== header.length || header.some(key => !key)) throw new Error('CSV headers must be unique and nonempty.');
  for (const key of required) if (!header.includes(key)) throw new Error('CSV requires the ' + key + ' column.');
  return records.map((fields, i) => {
    if (fields.length !== header.length) throw new Error('CSV record ' + (i + 2) + ' has the wrong number of columns.');
    return Object.fromEntries(header.map((key, j) => [key, fields[j].trim()]));
  });
}

export function numeric(value, label) {
  if (typeof value !== 'number' && (typeof value !== 'string' ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value))) throw new Error(label + ' is required and must be numeric.');
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(label + ' must be finite.');
  return number;
}

export const csv = rows => rows.map(row => row.map(value => {
  const field = String(value ?? '');
  return /[",\n\r]/.test(field) ? '"' + field.replaceAll('"', '""') + '"' : field;
}).join(',')).join('\n') + '\n';
