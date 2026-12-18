import { sourceFile, webFiles } from './paths.mjs';
import { paperFiles } from './paper.mjs';
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

const root = path.resolve(process.argv[2] ?? '.');
const out = path.resolve(process.argv[3] ?? 'dist');
if (out === root || root.startsWith(out + path.sep)) throw new Error('Output must not contain the source');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const files = new Set([...webFiles, ...paperFiles, 'output/Night-Atlas-Research-v1.zip',
  'docs/research/2026-12-18-calibration/averaging/field/readings.csv',
  ...['validation.csv','manufacturers.csv','optics.csv','uncertainty.csv','inventory.json','METHODOLOGY.md','FIELD.md','comparison-5.svg','comparison-9.svg'].map(name=>'research/v1/'+name), 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/catalogues/README.md', 'docs/ANALYSIS.md', 'docs/field/validation.csv',
  'data/catalogues/openngc_messier.csv', 'js/vendor/maplibre/maplibre-gl.css', 'js/vendor/maplibre/maplibre-gl.js', 'js/vendor/maplibre/LICENSE.txt', 'js/vendor/README.md']);
async function visit(file) {
  if (files.has(file)) return;
  files.add(file);
  const source = await readFile(path.join(root, file), 'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
    await visit(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1])));
  }
}
await visit('js/ui/app.js');
await visit('js/research/worker.js');
const report = [];
for (const file of [...files].sort()) {
  const source = path.join(root, sourceFile(file));
  const data = await readFile(source);
  const destination = path.join(out, file);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
  const gzip = gzipSync(data, { level: 9 }), brotli = brotliCompressSync(data);
  await writeFile(destination + '.gz', gzip);
  await writeFile(destination + '.br', brotli);
  report.push({ file, bytes: data.length, gzip: gzip.length, brotli: brotli.length });
}
const totals = report.reduce((sum, row) => {
  for (const key of ['bytes', 'gzip', 'brotli']) sum[key] += row[key];
  return sum;
}, { bytes: 0, gzip: 0, brotli: 0 });
await writeFile(path.join(out, 'asset-sizes.json'), JSON.stringify({ files: report, totals }, null, 2));
console.table(report.filter(row => row.bytes > 20000));
console.log(JSON.stringify({ files: report.length, totals }));
console.log('Serve .br/.gz with Content-Encoding and Vary: Accept-Encoding; plain static servers use original files. CDN scripts and tiles are excluded.');
