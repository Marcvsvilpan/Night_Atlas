import { readFileSync } from 'node:fs';
import { demoStudy, run, makeStudy } from '../../js/research/study.js';
import { readScene } from '../../js/model/installation.js';
const [, , file, mode] = process.argv;
const data = file && file !== 'demo' ? JSON.parse(readFileSync(file, 'utf8')) : demoStudy();
const saved = data.type ? readScene(data) : null;
const study = saved ? makeStudy(saved.scene, saved.observing) : (data.study ?? data);
const report = await run(study, mode ?? data.mode ?? 'transport');
if (data.sha256 && report.sha256 !== data.sha256)
  throw Error('Input fingerprint differs from the exported run.');
if (data.revision && data.revision !== report.revision)
  throw Error('Model revision differs from the exported run.');
if (data.result && data.mode === report.mode && JSON.stringify(data.result) !== JSON.stringify(report.result))
  throw Error('Results differ from the exported run.');
console.log(JSON.stringify(report, null, 2));
