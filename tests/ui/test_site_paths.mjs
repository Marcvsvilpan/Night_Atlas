import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { sourceFile, webFiles } from '../../scripts/site/paths.mjs';

// New site entry points must be available in development and in the build.
const entries = readdirSync('web').filter(name => /\.(html|css|json)$/.test(name));
assert.deepEqual([...webFiles].sort(), entries.sort());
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
