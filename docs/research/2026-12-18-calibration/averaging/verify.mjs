import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, freeze, score, aggregate, direct, predict, errors } from './field/pilot.mjs';

const read = file=>readFileSync(new URL(file,import.meta.url),'utf8');
const template=read('field/readings.csv');
const empty=JSON.parse(read('field/session.json'));
const rows=parse(template);
assert.equal(rows.length,18);
assert(rows.every(r=>Object.values(r).slice(2).every(v=>v==='')));
assert.throws(()=>freeze(empty,template),/site_id/);
assert.throws(()=>parse(template.replace('A05,2','A05,1')),/three repeats/);
assert.throws(()=>parse(template.split('\n').slice(0,-2).join('\n')),/three repeats/);
assert.throws(()=>freeze(empty,template.trimEnd()+'"target note"'),/Freeze before/);
assert.throws(()=>score(empty,template,{inputs:{},sha256:''}),/fingerprint/);
assert.throws(()=>aggregate([]),/scored session/);
assert.throws(()=>direct(0,0,0,1),/between/);
assert.equal(direct(0,0,1,.25),.25);
assert.equal(direct(0,1,0,.5),-1);

function table(file) {
  const [header,...lines]=read(file).trim().split('\n');
  const keys=header.split(',');
  return lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],v])));
}
const profiles=new Map(JSON.parse(read('rings.json')).map(p=>[p.id,p]));
const products=table('products.csv');
assert.equal(products.length,51*6*2);
const close=(x,y)=>assert.ok(Math.abs(x-y)<5.2e-8,x+' != '+y);
const methods=['same','cross','averaged','random'];
const cases=new Set();
for (const row of products) {
  const grid=profiles.get(row.id).lux[row.gapM];
  const plan={lamp_elevation_m:+row.gapM,stations:{}};
  for (const id of Object.keys(empty.stations)) {
    const radius=id.endsWith('05') ? +row.referenceM : Number(id.slice(1));
    plan.stations[id]={actual_radius_m:radius,meter_elevation_m:0};
  }
  const sums={same:0,cross:0,averaged:0,random:0};
  let wins=0,losses=0;
  for (let i=0;i<144;i++) {
    const j=(i+36)%144, ref=grid[row.referenceM];
    const predictions=predict(plan,{A05:ref[i],B05:ref[j]});
    let gain=0;
    for (const [id,prediction] of Object.entries(predictions)) {
      const actual=grid[Number(id.slice(1))][id[0]==='A'?i:j];
      const result=errors(prediction,actual);
      for (const k of methods) sums[k]+=result.absolute[k];
      gain+=result.gainLx/4;
    }
    if (gain>1e-10) wins++;
    if (gain< -1e-10) losses++;
  }
  for (const k of methods) close(sums[k]/576,+row[k+'Lx']);
  assert.deepEqual([wins,144-wins-losses,losses],[+row.wins,+row.ties,+row.losses]);
  if (losses) cases.add([row.manufacturer,row.gapM,row.referenceM,row.block].join('/'));
}
for (const r of table('counterexamples.csv')) {
  assert(+r.sameLx>+r.averagedLx);
  assert(cases.delete([r.manufacturer,r.gapM,r.referenceM,r.block].join('/')));
}
assert.equal(cases.size,0);
const clean=table('manufacturers.csv').filter(r=>r.scenario==='clean');
assert.equal(clean.length,12);
for (const row of clean) {
  assert.deepEqual([+row.better,+row.tied,+row.worse],[11,1,0]);
  const subset=products.filter(p=>p.gapM===row.gapM && p.referenceM===row.referenceM);
  const average=xs=>xs.reduce((a,b)=>a+b)/xs.length;
  const labels=[...new Set(subset.map(p=>p.block))];
  for (const key of ['samePct','averagedPct']) {
    const means=labels.map(b=>average(subset.filter(p=>p.block===b).map(p=>+p[key])));
    assert.ok(Math.abs(average(means)-Number(row[key]))<1e-7);
  }
}
console.log('Verified blank forms, field calculations, all file scores, loss coverage and block weighting.');
