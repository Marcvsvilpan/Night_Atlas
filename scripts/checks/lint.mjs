import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
let count = 0;
async function check(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = directory + '/' + entry.name;
    if (entry.isDirectory()) await check(file);
    else if (/\.m?js$/.test(file)) {
      const result = spawnSync(process.execPath, ['--check', file], { encoding:'utf8' });
      if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr);
      count++;
    }
  }
}
for (const directory of ['js', 'data', 'scripts', 'tests']) await check(directory);
console.log('Syntax checks passed: ' + count + ' JavaScript files (not style/type lint).');
