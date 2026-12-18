import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { blocks, direction, mean, scale } from '../model.mjs';

const read = name => readFileSync(new URL(name, import.meta.url));
const original = read('../profiles.json');
const { profiles } = JSON.parse(original);
const input = read('rings.json');
const rings = JSON.parse(input);
const hash = data => createHash('sha256').update(data).digest('hex');
assert.equal(hash(original), JSON.parse(read('../results.json')).profilesSha256);
assert.deepEqual(rings.map(p => [p.id,p.sha256]), profiles.map(p => [p.id,p.sha256]));
const sources = new Map(rings.map(p => [p.id,p]));
const byMaker = new Map();
for (const p of profiles) {
  const name = sources.get(p.id).manufacturer;
  if (!byMaker.has(name)) byMaker.set(name, []);
  byMaker.get(name).push(p);
}
const gaps = [4,6,7,8,10,12], references = [5,9];
const draws = 32, seed = 181226, eps = 1e-10;
const methods = ['same','cross','random','averaged'];
const scenarios = ['clean','referenceNoise','sharedGain','combined','largeNoise'];
const label = group => [...new Set(group.map(p => p.code))].sort().join('+');

function loss(a,b,targets,s) {
  let same = 0, cross = 0, averaged = 0;
  for (let t=0; t<2; t++) {
    const x=targets[2*t], y=targets[2*t+1];
    const left=a*s[t], right=b*s[t], midpoint=(left+right)/2;
    same += Math.abs(left-x) + Math.abs(right-y);
    cross += Math.abs(right-x) + Math.abs(left-y);
    averaged += Math.abs(midpoint-x) + Math.abs(midpoint-y);
  }
  return [same/4,cross/4,(same+cross)/8,averaged/4];
}
const classify = errors => {
  const delta = errors[3]-errors[0];
  return Math.abs(delta)<=eps ? 0 : Math.sign(delta);
};
function accumulator() {
  const sums = [0,0,0,0];
  let wins=0, ties=0, losses=0, flips=0, decisive=0;
  return {
    add(values, baseline) {
      const sign=classify(values);
      if (sign>0) wins++;
      else if (sign<0) losses++;
      else ties++;
      if (baseline) {
        decisive++;
        if (sign===-baseline) flips++;
      }
      for (let i=0;i<4;i++) sums[i]+=values[i];
    },
    finish(level) {
      const n=wins+ties+losses;
      const out={};
      methods.forEach((name,i)=>{
        out[name+'Lx']=sums[i]/n;
        out[name+'Pct']=100*out[name+'Lx']/level;
      });
      return {...out,winPct:100*wins/n,tiePct:100*ties/n,lossPct:100*losses/n,
        flipPct:100*flips/n,decisiveCleanPct:100*decisive/n};
    }
  };
}

function evaluate(p, gapM, referenceM) {
  const grid=sources.get(p.id).lux[gapM];
  const s=scale(gapM,0,referenceM);
  const ref=grid[referenceM], level=mean([...grid[8],...grid[12]]);
  for (const ring of [ref,grid[8],grid[12]]) {
    assert.equal(ring.length,144);
    assert.ok(ring.every(x=>Number.isFinite(x) && x>=0));
  }
  assert.ok(level>0);
  let state=(seed ^ Number(p.id))>>>0;
  const jitter=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return 2*state/2**32-1;
  };
  const stats=scenarios.map(accumulator);
  let worst=null, wins=0, ties=0, losses=0;
  for (let i=0;i<144;i++) {
    const j=(i+36)%144, a=ref[i], b=ref[j];
    const targets=[grid[8][i],grid[8][j],grid[12][i],grid[12][j]];
    const clean=loss(a,b,targets,s);
    const sign=classify(clean);
    stats[0].add(clean,sign);
    if (sign>0) wins++;
    else if (!sign) ties++;
    else {
      losses++;
      const excessPct=100*(clean[0]-clean[3])/level;
      if (!worst || excessPct>worst.excessPct) {
        worst={id:p.id,azimuthADeg:2.5*i,azimuthBDeg:2.5*j,refALx:a,refBLx:b,
          targetA8Lx:targets[0],targetB8Lx:targets[1],targetA12Lx:targets[2],targetB12Lx:targets[3],
          sameLx:clean[0],averagedLx:clean[3],excessPct};
      }
    }
    for (let d=0;d<draws;d++) {
      const gain=1+.05*jitter(), u=jitter(), v=jitter();
      const noise=targets.map(()=>jitter());
      stats[1].add(loss(a+.1*u,b+.1*v,targets,s),sign);
      stats[2].add(loss(a*gain,b*gain,targets.map(x=>x*gain),s),sign);
      for (const k of [3,4]) {
        const bound=k===3 ? .1 : .5;
        const observed=targets.map((x,t)=>gain*x+bound*noise[t]);
        stats[k].add(loss(a*gain+bound*u,b*gain+bound*v,observed,s),sign);
      }
    }
  }
  const scores=stats.map(t=>t.finish(level));
  const clean=scores[0];
  assert.ok(clean.averagedLx<=clean.randomLx+eps);
  assert.equal(scores[2].flipPct,0);
  if (gapM===7) {
    const even=[p.references[referenceM],p.h7[1],p.h7[2]];
    const odd=[referenceM===5?p.shift[0]:p.r9.shift,p.shift[1],p.shift[2]];
    [ref,grid[8],grid[12]].forEach((ring,k)=>ring.forEach((v,i)=>{
      assert.ok(Math.abs(v-(i%2?odd:even)[k][Math.floor(i/2)])<5.2e-9);
    }));
    const halves=[direction(even,s),direction(odd,s)];
    for (const key of ['same','cross','random']) {
      assert.ok(Math.abs(clean[key+'Lx']-mean(halves.map(t=>t[key])))<2e-8);
    }
    if (p.id==='910925866496' && referenceM===5) {
      assert.deepEqual([wins,ties,losses],[92,18,34]);
      assert.deepEqual(methods.map(m=>+clean[m+'Lx'].toFixed(3)),[2.094,4.158,3.126,3.054]);
    }
  }
  return {scores,worst,product:{id:p.id,test:p.test,meanTargetLx:level,...clean,wins,ties,losses}};
}

const products=[], blockRows=[], manufacturers=[], counterexamples=[];
const average = rows => Object.fromEntries(Object.keys(rows[0]).map(key=>[key,mean(rows.map(r=>r[key]))]));
const effect = scores => ({
  gainPoints:scores.averagedPct-scores.samePct,
  reductionPct:scores.averagedPct===0 ? null : 100*(1-scores.samePct/scores.averagedPct)
});
for (const [manufacturer,sample] of byMaker) {
  const groups=blocks(sample);
  for (const gapM of gaps) for (const referenceM of references) {
    const cell={manufacturer,gapM,referenceM};
    const byBlock=groups.map(group=>{
      const key={...cell,block:label(group)};
      const runs=group.map(p=>evaluate(p,gapM,referenceM));
      products.push(...runs.map(r=>({...key,...r.product})));
      const worst=runs.map(r=>r.worst).filter(Boolean).sort((a,b)=>b.excessPct-a.excessPct)[0];
      if (worst) counterexamples.push({...key,...worst});
      return scenarios.map((scenario,k)=>{
        const scores=average(runs.map(r=>r.scores[k]));
        blockRows.push({...key,scenario,files:group.length,...scores,...effect(scores)});
        return scores;
      });
    });
    scenarios.forEach((scenario,k)=>{
      const rows=byBlock.map(r=>r[k]);
      const scores=average(rows);
      const gains=rows.map(row=>effect(row).gainPoints);
      const better=gains.filter(v=>v>1e-8).length, worse=gains.filter(v=>v< -1e-8).length;
      manufacturers.push({...cell,scenario,files:sample.length,blocks:groups.length,
        better,tied:groups.length-better-worse,worse,...scores,...effect(scores)});
    });
  }
}
function emit(name,contents) {
  const path=new URL(name,import.meta.url);
  if (process.argv.includes('--write')) writeFileSync(path,contents);
  else assert.ok(read(path).toString()===contents,'Stale supplement output '+name);
}
function csv(name,rows) {
  const keys=Object.keys(rows[0]);
  const cell=v=>typeof v==='number'?+v.toFixed(7):v;
  emit(name,[keys.join(','),...rows.map(row=>keys.map(k=>cell(row[k])).join(','))].join('\n')+'\n');
}
csv('products.csv',products);
csv('blocks.csv',blockRows);
csv('manufacturers.csv',manufacturers);
csv('counterexamples.csv',counterexamples);
emit('run.json',JSON.stringify({profilesSha256:hash(original),ringsSha256:hash(input),
  gaps,references,targets:[8,12],origins:144,stepDeg:2.5,draws,seed,scenarios,
  tieToleranceLx:eps,pairs:products.length*144},null,2)+'\n');
console.log('Averaging comparison verified for',products.length*144,'pairs,',counterexamples.length,'block and geometry combinations with losses.');
