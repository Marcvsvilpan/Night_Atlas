import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { sourceFile, webFiles, versionAssets } from '../../scripts/site/paths.mjs';

const version = '1234abcd';
const html = versionAssets('index.html', readFileSync('web/index.html', 'utf8'), version);
assert.ok(html.includes('src="js/ui/app.js?v=1234abcd"'));
assert.ok(html.includes('href="web/styles/map.css?v=1234abcd"'));
assert.ok(html.includes('href="js/vendor/maplibre/maplibre-gl.js?v=1234abcd"'));
const moduleSource = `import '../model/a.js'; new URL("./worker.js", import.meta.url); loadMapScript('js/vendor/maplibre/maplibre-gl.js');`;
assert.equal(versionAssets('js/ui/app.js', moduleSource, version), moduleSource.replaceAll('.js', '.js?v=1234abcd'));
const external = `loadMapScript('https://example.org/lib.js'); new URL('../../data/mit/', import.meta.url);`;
assert.equal(versionAssets('js/ui/app.js', external, version), external);

const entries = readdirSync('web').filter(name => /\.(html|css|json)$/.test(name));
assert.deepEqual([...webFiles].sort(), entries.sort());
const styles = readdirSync('web/styles').filter(file => file.endsWith('.css')).sort();
const linked = [...readFileSync('web/index.html', 'utf8').matchAll(/href="web\/styles\/([^"]+\.css)"/g)];
assert.deepEqual(linked.map(match => match[1]).sort(), styles, 'Load each application stylesheet exactly once');
for (const name of webFiles) {
  assert.equal(sourceFile(name), 'web/' + name);
  if (!name.endsWith('.html')) continue;
  const html = readFileSync(sourceFile(name), 'utf8');
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(url)) continue;
    const path = decodeURIComponent(new URL(url, 'https://example.org/').pathname.slice(1));
    assert.ok(statSync(sourceFile(path)).isFile(), name + ' links to ' + url);
  }
}
