import {readFileSync} from 'node:fs';
import {scale,predict,regular} from './model.mjs';
const study=JSON.parse(readFileSync(new URL('results.json',import.meta.url)));
const [kArg,rArg,...args]=process.argv.slice(2);
const k=Number(kArg),r=Number(rArg);
if(!study.budgets.some(t=>t.k===k) || ![5,9].includes(r))
  throw new Error('Use node plan.mjs <1|2|3|4|6|12> <5|9> [optional direct lux at every station]');
const readings=args.map(Number);
if(readings.length && (readings.length!==k||args.some(a=>!a.trim())||!readings.every(Number.isFinite)))
  throw new Error('Supply exactly one finite number per station or omit readings.');
const group=(r===5?study.budgets:study.fixedNine).find(t=>t.k===k);
const result={referenceRadiusM:r,heightGapM:7,azimuthOffsetsDeg:Array.from({length:k},(_,i)=>i*360/k),
  targetRadiiM:[8,12],stepDeg:5,model:'direct horizontal lux, constant intensity along each bearing',
  benchmarkBlockMeanNmaePercent:group.even,
  scope:'Idealized manufacturer simulation. No site-specific error guarantee. Angles start at station one and increase clockwise. Signed readings retained.'};
if(readings.length){
  result.inputsLx=readings;
  result.predictionsLx=predict(regular(k),readings,scale(7,0,r));
}
console.log(JSON.stringify(result,null,2));
