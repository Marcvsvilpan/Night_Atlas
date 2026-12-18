import { M, seq, mean, level, costs, scale, regular, score, optimal, close, subsets } from './model.mjs';
import assert from 'node:assert/strict';
export const radii=[3,5,7,9,10,11,13,15];
export function radiusStudy(groups,budgets,label){
  const blocks=groups.map(g=>({
    block:label(g), products:g.length,
    curves:radii.map(r=>{
      const c=g.map(p=>{
        const ring=p.references[r];
        assert.equal(ring.length,72);
        assert.ok(ring.every(v=>Number.isFinite(v)&&v>=0));
        if(r===5) assert.deepEqual(ring,p.h7[0]);
        const grid=[ring,...p.h7.slice(1)];
        const s=scale(7,0,r);
        const lux=costs(grid,s);
        const perRing=[1,2].map(j=>costs([ring,grid[j],grid[j]],[s[j-1],s[j-1]]));
        return {lux,perRing,relative:lux.map(v=>v*100/level(grid))};
      });
      const avg=f=>seq(M+1).map(i=>mean(c.map(t=>f(t)[i])));
      return {r,loss:avg(t=>t.relative),lux:avg(t=>t.lux),near:avg(t=>t.perRing[0]),far:avg(t=>t.perRing[1])};
    })
  }));
  function select(train,k){
    return radii.map((r,j)=>{
      const cost=seq(M+1).map(i=>mean(train.map(b=>b.curves[j].loss[i])));
      const best=optimal(cost,k);
      close(best.value,Math.min(...subsets[k].map(a=>score(cost,a))));
      return {r,j,...best};
    }).sort((a,b)=>a.value-b.value)[0];
  }
  const folds=blocks.flatMap(b=>budgets.map(k=>{
    const {r,j,gaps,value}=select(blocks.filter(o=>o!==b),k);
    const test=b.curves[j],base=b.curves[radii.indexOf(5)];
    return {block:b.block,k,r,gaps,train:value,heldOut:score(test.loss,gaps),
      base:score(base.loss,regular(k)),lux:score(test.lux,gaps),
      near:score(test.near,gaps),far:score(test.far,gaps),
      baseNear:score(base.near,regular(k)),baseFar:score(base.far,regular(k))};
  }));
  const summary=budgets.map(k=>{
    const subset=folds.filter(f=>f.k===k);
    const avg=key=>mean(subset.map(row=>row[key]));
    const all=select(blocks,k);
    return {k,fullDataRadius:all.r,fullDataGaps:all.gaps,
      heldOut:avg('heldOut'),lux:avg('lux'),near:avg('near'),far:avg('far'),
      baseNear:avg('baseNear'),baseFar:avg('baseFar'),
      improved:subset.filter(f=>f.heldOut<f.base-1e-8).length,
      under30:subset.filter(f=>f.heldOut<=30).length,under40:subset.filter(f=>f.heldOut<=40).length,
      fixed:radii.map((r,j)=>mean(blocks.map(b=>score(b.curves[j].loss,regular(k)))))};
  });
  return {radii,summary,folds};
}
