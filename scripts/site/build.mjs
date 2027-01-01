import { sourceFile, webFiles, versionAssets } from './paths.mjs';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

const root = path.resolve(process.argv[2] ?? '.');
const out = path.resolve(process.argv[3] ?? 'dist');
if (out === root || root.startsWith(out + path.sep)) throw new Error('Output must not contain the source');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const files = new Set([...webFiles,
  ...(await readdir(path.join(root, 'web/styles'))).filter(name => name.endsWith('.css')).map(name => 'web/styles/' + name),
  ...(await readdir(path.join(root, 'data/mit'))).filter(name => /^(?:[a-zA-Z0-9-]+\.pbf|OFL\.txt)$/.test(name)).map(name => 'data/mit/' + name),
  'LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/catalogues/README.md', 'docs/examples/one-lamp.json',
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
await visit('js/ui/dark-spots-worker.js');
await visit('js/ui/night-worker.js');
await visit('data/catalogues/hyg-stars.js');
await visit('js/ui/ground-preview-worker.js');
// Give every script and stylesheet in a release the same cache key.
const hash = createHash('sha256');
const sources = new Map();
for (const file of [...files].sort()) {
  const data = await readFile(path.join(root, sourceFile(file)));
  sources.set(file, data);
  if (/\.(html|js|css)$/.test(file) || file === 'docs/examples/one-lamp.json') hash.update(file).update(data);
}
const version = hash.digest('hex').slice(0, 12);
const report = [];
for (const [file, source] of sources) {
  const data = /\.(html|js)$/.test(file)
    ? Buffer.from(versionAssets(file, source.toString('utf8'), version))
    : source;
  const destination = path.join(out, file);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, data);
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
console.log('Serve .br/.gz with Content-Encoding and Vary: Accept-Encoding; plain static servers use original files. Totals include the MIT starter map and exclude external downloads.');
