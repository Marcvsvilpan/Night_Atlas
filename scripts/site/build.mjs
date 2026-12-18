import { sourceFile, webFiles } from './paths.mjs';
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

// Native ESM deployment: no runtime dependency or source transformation.
const root = path.resolve(process.argv[2] ?? '.');
const out = path.resolve(process.argv[3] ?? 'dist');
if (out === root || root.startsWith(out + path.sep)) throw new Error('Output must not contain the source');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const files = new Set([...webFiles, 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/catalogues/README.md',
  'docs/research/2026-12-11-numerical-accuracy/results.json',
  'docs/research/2026-12-11-field-engine/REPORT.md',
  'docs/research/2026-12-11-field-engine/conditional-results.json',
  'docs/research/2026-12-11-numerical-accuracy/REPORT.md', 'docs/methods/SCIENTIFIC_CORRECTIONS.md',
  'archive/Вильпан Марк.docx', 'js/vendor/maplibre/maplibre-gl.css', 'js/vendor/maplibre/LICENSE.txt', 'js/vendor/README.md']);
async function visit(file) {
  if (files.has(file)) return;
  files.add(file);
  const source = await readFile(path.join(root, file), 'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
    await visit(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1])));
  }
}
await visit('js/ui/app.js');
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
