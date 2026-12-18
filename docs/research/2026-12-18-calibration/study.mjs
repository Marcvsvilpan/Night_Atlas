import {radiusStudy} from './radius.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {N,M,seq,mean,mix,close,scale,regular,level,blocks,direction,costs,score,optimal,subsets,trial} from './model.mjs';
const file = name=>new URL(name,import.meta.url);
const data=readFileSync(file('profiles.json'));
const {profiles,excluded}=JSON.parse(data);
const sample=JSON.parse(readFileSync(file('sample.json')));
assert.deepEqual([...new Set(sample.map(a=>a[1]))].sort(),[...profiles,...excluded].map(p=>p.id).sort());
const budgets=[1,2,3,4,6,12];
const groups=blocks(profiles);
const label = group=>[...new Set(group.map(p=>p.code))].sort().join('+');
const average=(groups,f)=>mean(groups.map(g=>mean(g.map(f))));
const weighted=f=>average(groups,f);
const percent=(p,v)=>100*v/level(p.h7);
const regularError=(grid,k,s)=>100*score(costs(grid,s),regular(k))/level(grid);
const meanCosts=(train,key)=>seq(M+1).map(i=>average(train,p=>percent(p,p[key][i])));
for(const p of profiles){
  for(const a of [...p.h5,...p.h7,...p.h9,...p.shift,p.inner,p.outer]){
    assert.equal(a.length,N);
    assert.ok(a.every(x=>Number.isFinite(x)&&x>=0));
  }
  assert.ok(level(p.h7)>0 && mean(p.h7[0])>0);
  p.uniform=costs(p.h7,scale());
  p.cosine=costs(p.h7,scale(7,1.7));
  p.paired=direction(p.h7,scale());
  p.alt=direction(p.h7,scale(7,1.7));
  p.dense=100*p.paired.same/level(p.h7);
}
const rows=[],folds=[];
for(const group of groups){
  const train=groups.filter(g=>g!==group);
  const c=meanCosts(train,'uniform');
  const factors=[1,2].map(j=>average(train,p=>mean(p.h7[j])/mean(p.h7[0])));
  for(const p of group) p.fitted=costs(p.h7,factors);
  for(const k of budgets){
    const best=optimal(c,k), even=regular(k);
    close(best.value,Math.min(...subsets[k].map(a=>score(c,a))));
    folds.push({block:label(group),k,gaps:best.gaps,trainNmae:best.value,factors});
    for(const p of group){
      const lux=score(p.uniform,even);
      const n=v=>percent(p,v);
      const row={block:label(group),id:p.id,k,lux,even:n(lux),
        random:n(mean(subsets[k].map(a=>score(p.uniform,a)))),
        selected:n(score(p.uniform,best.gaps)),cosine:n(score(p.cosine,even)),fitted:n(score(p.fitted,even)),
        low:regularError(p.h5,k,scale(5)),high:regularError(p.h9,k,scale(9)),
        shifted:regularError(p.shift,k,scale())};
      rows.push(row);
      p[k]=row;
    }
  }
}
function summary(k){
  const avg=key=>weighted(p=>p[k][key]);
  const out=Object.fromEntries(['even','random','selected','cosine','fitted','low','high','shifted','lux'].map(t=>[t,avg(t)]));
  const values=groups.map(g=>mean(g.map(p=>p[k].even)));
  return {k,...out,minBlock:Math.min(...values),maxBlock:Math.max(...values),
    productWeighted:mean(profiles.map(p=>p[k].even)),
    betterThanPrevious:k===1?null:groups.filter(g=>mean(g.map(p=>p[k].even-p[budgets[budgets.indexOf(k)-1]].even)) < -1e-8).length,
    under30:values.filter(v=>v<=30).length,under40:values.filter(v=>v<=40).length};
}
function pairReport(key) {
  const err=t=>weighted(p=>percent(p,p[key][t]));
  return {same:err('same'),cross:err('cross'),random:err('random'),
    lossesPercent:weighted(p=>100*p[key].losses/N),winsPercent:weighted(p=>100*p[key].wins/N),
    improvedBlocks:groups.filter(g=>mean(g.map(p=>percent(p,p[key].cross-p[key].same)))>1e-8).length};
}
const byBlock=groups.map(g=>({block:label(g),products:g.map(p=>p.id),even:budgets.map(k=>mean(g.map(p=>p[k].even))),
  dense:mean(g.map(p=>p.dense)),randomPair:mean(g.map(p=>percent(p,p.paired.random))),
  lossesPercent:mean(g.map(p=>100*p.paired.losses/N))}));

const seed=180726,draws=4096;
let state=seed;
const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32;};
const pick=a=>a[Math.floor(rand()*a.length)];
const jitter=v=>v*(2*rand()-1);
const quantiles=xs=>{
  const sorted=xs.slice().sort((a,b)=>a-b);
  return {mean:mean(xs),p05:sorted[Math.floor(.05*xs.length)],p50:sorted[Math.floor(.50*xs.length)],p95:sorted[Math.floor(.95*xs.length)]};
};
function simulate(radius){
state=seed;
const trials=budgets.map(()=>({clean:[],gain:[],position:[],noise:[],all:[],delta:[]}));
for(let d=0;d<draws;d++){
  const p=pick(pick(groups)),offset=Math.floor(rand()*N);
  const gain=1+jitter(.05);
  const grid=[p.references[radius],p.h7[1],p.h7[2]],sensor=radius===5?p:p.r9;
  const values=seq(N).map(i=>{
    const radial=jitter(1),az=jitter(1),noise=jitter(.1);
    const ref=grid[0],x=ref[i];
    const off=radial<0?sensor.inner:sensor.outer;
    const at=j=>mix(ref[j],off[j],Math.abs(radial));
    const moved=mix(at(i),at((i+(az<0?-1:1)+N)%N),Math.abs(az));
    return {clean:x,gain:x*gain,position:moved,noise:x+noise,all:moved*gain+noise};
  });
  budgets.forEach((k,i)=>{
    const a=trials[i];
    for(const key of ['clean','gain','position','noise','all']){
      a[key].push(percent(p,trial(grid,regular(k),scale(7,0,radius),offset,j=>values[j][key])));
    }
    a.delta.push(a.all.at(-1)-a.clean.at(-1));
  });
}
const summary=trials.map((t,i)=>({k:budgets[i],...Object.fromEntries(Object.entries(t).map(([k,v])=>[k,quantiles(v)]))}));
return {summary,trials};
}
const baseMC=simulate(5),outerMC=simulate(9);
const uncertainty=baseMC.summary;
const pairedMC=budgets.map((k,i)=>{
  const changes=outerMC.trials[i].all.map((x,j)=>x-baseMC.trials[i].all[j]);
  return {k,...quantiles(changes),improvementRate:mean(changes.map(x=>Number(x<0)))};
});
const deployment=budgets.map(k=>({k,...optimal(meanCosts(groups,'uniform'),k)}));
const radius=radiusStudy(groups,budgets,label);
const fixedNine=budgets.map(k=>{
  const rows=profiles.map(p=>{
    const alt=(a,b,h)=>regularError([a,b[1],b[2]],k,scale(h,0,9));
    const value=alt(p.references[9],p.h7,7);
    return {p,value,low:alt(p.r9.low,p.h5,5),high:alt(p.r9.high,p.h9,9),shifted:alt(p.r9.shift,p.shift,7)};
  });
  const avg=key=>weighted(p=>rows.find(r=>r.p===p)[key]);
  const byTest=[...new Set(profiles.map(p=>p.test))].map(id=>rows.filter(r=>r.p.test===id));
  close(avg('value'),radius.summary.find(r=>r.k===k).fixed[3]);
  return {k,even:avg('value'),low:avg('low'),high:avg('high'),shifted:avg('shifted'),
    productWeighted:mean(rows.map(r=>r.value)),
    tests:byTest.length,basePerTest:mean(byTest.map(t=>mean(t.map(r=>r.p[k].even)))),
    perTest:mean(byTest.map(t=>mean(t.map(r=>r.value))))};
});
const yawRows=profiles.flatMap(p=>seq(N/4).map(o=>{
  const result={id:p.id,block:p[1].block,azimuthDeg:5*o};
  for(const r of [5,9]){
    const s=scale(7,0,r);
    const grid=[p.references[r],...p.h7.slice(1)];
    const run=(grid,f)=>trial(grid,regular(4),f,o,j=>grid[0][j]);
    result['pooled'+r]=percent(p,run(grid,s));
    for(const j of [1,2]){
      const target=grid[j];
      result[(j===1?'near':'far')+r]=100*run([grid[0],target,target],[s[j-1],s[j-1]])/mean(target);
    }
  }
  return result;
}));
const averageYaw=f=>weighted(p=>mean(yawRows.filter(a=>a.id===p.id).map(f)));
const four={lossPercent:100*averageYaw(a=>Number(a.pooled9>a.pooled5+1e-8)),
  ...Object.fromEntries(['near5','near9','far5','far9','pooled5','pooled9'].map(k=>[k,averageYaw(a=>a[k])]))};
close(four.pooled5,summary(4).even);
close(four.pooled9,fixedNine.find(x=>x.k===4).even);
const report={four,radius,fixedNine,uncertaintyNine:outerMC.summary,pairedMC,profilesSha256:createHash('sha256').update(data).digest('hex'),products:profiles.length,
  excluded:excluded.length,blocks:groups.length,seed,draws,uniform:pairReport('paired'),cosine:pairReport('alt'),
  budgets:budgets.map(summary),byBlock,uncertainty,folds,deployment};
const csv=arr=>[Object.keys(arr[0]),...arr.map(a=>Object.values(a))].map(r=>r.join(',')).join('\n')+'\n';
const productTable=profiles.map(p=>({id:p.id,test:p.test,code:p.code,block:p[1].block,levelLx:level(p.h7),
  sameLx:p.paired.same,crossLx:p.paired.cross,randomLx:p.paired.random,losses:p.paired.losses,wins:p.paired.wins}));
const emit=(name,s)=>{
  if(process.argv.includes('--write')) writeFileSync(file(name),s);
  else assert.equal(readFileSync(file(name),'utf8')===s,true,'Stale '+name);
};
const round=x=>typeof x==='number'?+x.toFixed(7):x;
const rounded=arr=>arr.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,round(v)])));
emit('results.json',JSON.stringify(report,(k,v)=>round(v),2)+'\n');
emit('orientations.csv',csv(rounded(yawRows)));
emit('errors.csv',csv(rounded(rows)));
emit('direction.csv',csv(rounded(productTable)));
console.table(rounded(report.budgets));
console.log('Verified',profiles.length,'files in',groups.length,'blocks and',draws,'paired draws.');
