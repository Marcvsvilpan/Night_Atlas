import assert from 'node:assert/strict';
import { exampleScene } from '../../js/model/installation.js';
import { makeStudy, demoStudy, run, benchmark } from '../../js/research/study.js';
import { solve, atmosphere, integrateSky } from '../../js/research/transport.js';
import { parseIes, parseLdt, intensityProfile } from '../../js/research/photometry.js';
import { indices, optimize, uncertainty } from '../../js/research/statistics.js';
import { fieldStudy, fitScales } from '../../js/research/field.js';

const close=(v,x,t=1e-9)=>assert.ok(Math.abs(v-x)<t, v+' differs from '+x);
const ies='IESNA:LM-63-2002\nTILT=NONE\n1 -1 1 3 1 1 2 0 0 0 1 1 1\n0 90 180 0 100 100 100';
const profile=intensityProfile(parseIes(ies));
close(profile.flux,400*Math.PI);
close(profile.upward,.5);
close(profile.quadratureRatio,1);
assert.throws(()=>parseIes(ies.replace('NONE','INCLUDE')),/TILT/);
const down=parseIes(ies.replace('3 1 1 2','2 1 1 2').replace('180 0 100','0'));
close(intensityProfile(down).upward,0);
close(intensityProfile({...down,tiltDeg:180}).upward,1);
const ldt=Array(42).fill('0');
for(const i of [2,3,23,25,26]) ldt[i]='1';
ldt[5]='3'; ldt[28]='1000';
const file=[...ldt,0,0,90,180,100,100,100].join('\n');
close(intensityProfile(parseLdt(file)).flux,400*Math.PI);
assert.throws(()=>parseLdt(file+'\n42'),/table size/);

const map=exampleScene();
const study=makeStudy(map,{longitudeDeg:37.7752,latitudeDeg:55.861,elevationM:0,target:'polaris',
  date:'2026-01-10',minute:720,opticalDepth:.05});
assert.equal(study.scene.patches.length,2);
assert.ok(solve(study.scene).lux[0]>0);
study.scene.lamps[0].dim=0;
assert.equal(map.fixtures[0].dim,1);

const demo=demoStudy(),s=demo.scene;
const report=await run(demo,'transport'), out=report.result;
assert.deepEqual(report,await run(JSON.parse(JSON.stringify(demo)),'transport'));
assert.match(report.sha256,/^[a-f0-9]{64}$/);
assert.match(report.revision,/^[a-f0-9]{64}$/);
assert.ok(out.electrons>0 && out.L>0 && out.scotopicLux[0]>0);
assert.ok(out.budgets.every(b=>b.successiveW.length===2&&b.maxTransfer<=1));
close(out.sky.solidAngleSr,2*Math.PI);
assert.equal(integrateSky([{L:null,mu:.5}]).mean,null);
const direct={...s,patches:[],atmosphere:{rayleigh:0,aerosol:0}};
const one=solve(direct);
assert.equal(one.L,0);
assert.equal(solve({...s,atmosphere:{...s.atmosphere,albedo:0}}).L,0);
const mono=solve({...direct,bins:[{nm:555,weight:1,filter:1,qe:1}]});
close(mono.lux[0],one.lux[0]);
// Regression values from the separate surface and air exchange passes.
for (const [orders,expected] of [[1,6.061170155992828e-7],[2,6.061324942475306e-7],[3,6.061399909078706e-7],[5,6.061399967811851e-7]]) {
  const result=solve({...s,grid:{...s.grid,orders}});
  close(result.L/expected,1,1e-12);
}
const rescaled=solve({...s,bins:s.bins.map(b=>({...b,weight:2*b.weight}))});
assert.deepEqual(rescaled,solve(s));
assert.throws(()=>solve({...s,bins:s.bins.map(b=>({...b,weight:0}))}),/positive photopic flux/);
assert.equal(solve({...s,directions:[{azimuth:0,altitude:-5}]}).L,null);
const terrain=[{id:'hill',baseM:0,heightM:15,heightProvenance:'measured',source:'test',
  footprint:[[1,-2],[2,-2],[2,2],[1,2]]}];
const blocked=solve({...direct,terrain,directions:[{azimuth:90,altitude:30}]});
assert.equal(blocked.lux[0],0);
assert.equal(blocked.L,null);
const foliage=[{min:[2,-1,0],max:[6,1,10],density:.2,k:.6}];
close(solve({...direct,foliage}).lux[0]/one.lux[0],Math.exp(-.12*Math.hypot(4,5)));
const air=atmosphere({...direct.atmosphere,clouds:[{base:2,depth:3,extinction:.1}]},555);
close(air.transmission([0,0,0],[0,0,10],10),Math.exp(-.3));
assert.throws(()=>solve({...s,bins:[{nm:379}]}),/spectral/);
assert.throws(()=>solve({...s,grid:{...s.grid,steps:0}}),/grid/);
assert.ok(benchmark(demo).passed);
assert.equal(benchmark({...demo,references:[{source:'deliberate mismatch',quantity:'lux',index:0,value:0}]}).passed,false);

const small={...demo,samples:24,scene:direct,alternative:direct,ranges:{lamp:{efficacy:[.9,1.1]}}};
const a=uncertainty(small);
assert.deepEqual(a,(await run(small,'uncertainty')).result);
assert.throws(()=>uncertainty({...small,alternative:{...direct,band:'other'}}),/matching/);
assert.equal(a.lux.pairedChange.sd,0);
assert.equal(a.lux.sobol[0].first,1);
assert.equal(a.radiance.sobol,null);
assert.equal(indices([[1,1,1],[1,1,1]]),null);
const fail=uncertainty({...small,ranges:{invalid:{efficacy:[-2,-1]}}});
assert.equal(fail.lux.invalid,24);
const opt=(await run({...demo,samples:12},'optimize')).result;
assert.ok(opt.audit.feasible&&opt.selected===3);
assert.equal(optimize({...small,limits:s.receivers.map(()=>[1000,2000])}).selected,null);

const fit=fitScales([[1,1],[1,2]],[3,5],[[1,.2],[.2,1]]);
close(fit.scales[0],1,1e-7);close(fit.scales[1],2,1e-7);
assert.throws(()=>fitScales([[1,1]],[2],[[1]]),/identifiable/);
assert.ok(fitScales([[1,1]],[2],[[1]],{mean:[1,1],covariance:[[1,0],[0,1]]}).priorDependent);
assert.throws(()=>fitScales([[1]],[1],[[0]]),/positive definite/);
const field=fieldStudy(demo);
close(field.fit.scales[0],12.3/out.lux[0]);
assert.equal(field.metrics.n,2);
const switched=structuredClone(demo);
for (const row of switched.observations.slice(1)) {
  row.quantity='contrast';
  row.a=[1];
  row.b=[.25];
}
for (const row of fieldStudy(switched).evaluations) {
  close(row.basis[0],.75*out.lux[row.index],1e-12);
}
assert.equal(field.bootstrap.bias.n,500);
const changed=structuredClone(demo);
changed.observations[1].measured+=20;
assert.deepEqual(fieldStudy(changed).fit,field.fit);
changed.observations[1].interval=[0,60];changed.observations[1].intervalSource='test';
assert.equal(fieldStudy(changed).metrics.coverage,1);
changed.observations[1].units='W';
assert.throws(()=>fieldStudy(changed),/metadata/);
assert.throws(()=>fieldStudy({...demo,utc:'different'}),/mismatch/);
assert.throws(()=>fieldStudy({...demo,observations:[demo.observations[0],demo.observations[0]]}),/independent/);
