import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const tests = readdirSync('tests', { recursive: true })
  .filter(file => /^test_.*\.mjs$/.test(basename(file)))
  .sort();
if (!tests.length) throw new Error('No tests found');

for (const file of tests) {
  const run = spawnSync(process.execPath, [join('tests', file)], { encoding: 'utf8' });
  console.log((run.status === 0 ? 'PASS ' : 'FAIL ') + file);
  if (run.status !== 0) {
    console.error(run.error ?? (run.stderr || run.stdout));
    process.exitCode = 1;
  } else if (['test_field.mjs', 'test_replay.mjs', 'test_surface_sky.mjs'].includes(basename(file))) {
    process.stdout.write(run.stdout);
  }
}
