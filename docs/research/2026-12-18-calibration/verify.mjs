import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { N,seq,mean,scale,regular,score,optimal,subsets,costs,direction,trial,close,blocks,level,predict } from './model.mjs';
import { radiusStudy } from './radius.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
const {profiles}=read('profiles.json'), results=read('results.json');
const groups=blocks(profiles);
assert.equal(groups.length,12);
assert.equal(profiles.length,51);
assert.equal(new Set(profiles.map(p=>p.test)).size,27);
for(const key of ['test','code']){
  const sets=groups.map(g=>new Set(g.map(p=>p[key])));
  sets.forEach((g,i)=>sets.slice(i+1).forEach(h=>g.forEach(x=>assert.ok(!h.has(x)))));
}
const ring=seq(N).map(()=>10);
const constant=[ring,...scale().map(s=>ring.map(x=>s*x))];
for(const k of [1,2,3,4,6,12]){
  close(score(costs(constant,scale()),regular(k)),0);
  assert.equal(subsets[k].length,({1:12,2:66,3:220,4:495,6:924,12:1})[k]);
}
const data=seq(N).map(i=>10+Math.sin(i*Math.PI/36));
const reversed=[data,...scale().map(s=>data.map(x=>s*(20-x)))];
assert.ok(direction(reversed,scale()).losses>0);
const ramp=predict([3,3,3,3],[2,4,6,8],[1])[0];
close(ramp[9],3); close(ramp[63],5); close(ramp[0],2);
const artificial=[0,5,4,6,2,10,9,10,8,7,5,4,15];
for(let k=1;k<=12;k++) close(optimal(artificial,k).value,Math.min(...subsets[k].map(a=>score(artificial,a))));
assert.throws(()=>optimal(artificial,0));
for(const p of profiles) for(const r of [5,9]){
  const grid=[p.references[r],...p.h7.slice(1)];
  const s=scale(7,0,r),c=costs(grid,s);
  for(const a of [[12],[3,3,3,3],[6,3,3],[2,1,5,4]]){
    const direct=mean(seq(N).map(o=>trial(grid,a,s,o,j=>grid[0][j])));
    close(direct,score(c,a));
  }
}
const modified=structuredClone(groups);
for(const p of modified[0]) for(const i of [1,2]) p.h7[i]=p.h7[i].map(x=>2*x+1);
const name=g=>[...new Set(g.map(p=>p.code))].sort().join('+');
const held=radiusStudy(modified,[4],name).folds[0];
const original=results.radius.folds.find(f=>f.block===held.block&&f.k===4);
assert.equal(held.r,original.r);assert.deepEqual(held.gaps,original.gaps);
assert.ok(Math.abs(held.heldOut-original.heldOut)>1);
assert.ok(results.radius.summary.find(t=>t.k===4).heldOut<results.budgets.at(-1).even);
assert.equal(results.radius.folds.filter(f=>f.k===4&&f.r===9).length,12);
assert.ok(results.fixedNine[0].even>results.budgets[0].even);
console.log('Verified physical controls, disjoint blocks, all subset optima, direct rotations, holdout isolation and study conclusions.');
