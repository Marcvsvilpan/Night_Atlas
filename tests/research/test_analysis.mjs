import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
assert.ok(solve({...s,grid:{...s.grid,orders:1}}).L<out.L);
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
assert.deepEqual(a,uncertainty(small));
assert.throws(()=>uncertainty({...small,alternative:{...direct,band:'other'}}),/matching/);
assert.equal(a.lux.pairedChange.sd,0);
assert.equal(a.lux.sobol[0].first,1);
assert.equal(a.radiance.sobol,null);
assert.equal(indices([[1,1,1],[1,1,1]]),null);
const fail=uncertainty({...small,ranges:{invalid:{efficacy:[-2,-1]}}});
assert.equal(fail.lux.invalid,24);
const opt=optimize({...demo,samples:12});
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
const html=readFileSync('web/index.html','utf8');
for(const [,id] of readFileSync('js/ui/analysis.js','utf8').matchAll(/get\('([\w-]+)'\)/g))
  assert.ok(html.includes('id="lab-'+id+'"'),id);
assert.doesNotMatch(html,/data-workspace="analysis"|id="view-analysis"|id="study-analyze"/);
assert.match(html, /id="view-research"[\s\S]*href="#methods">Methods and equations</);
assert.match(html, /href="#maths-calculator">Advanced analysis</);
assert.doesNotMatch(html, /data-workspace="methods"/);
const maths=html.slice(html.indexOf('id="view-methods"'),html.indexOf('<!-- maths-reference:end -->'));
assert.match(maths,/id="maths-open" href="#maths-calculator"/);
assert.match(maths,/id="maths-research-analysis-models"[^]*<details id="maths-calculator"[^]*id="lab-run"[^]*id="lab-out"/);

const {initAnalysis}=await import('../../js/ui/analysis.js');
class Element {
  value='';
  children=[];
  selectedOptions=[{textContent:'Calculation'}];
  focus(){}
  append(el){this.children.push(el);}
  replaceChildren(...els){this.children=els;this.value=els[0]?.value??'';}
  setAttribute(){}
  getContext(){return new Proxy({},{get:()=>()=>{}});}
  addEventListener(event,listener){this['on'+event]=listener;}
  click(){return this.onclick();}
  querySelector(){return this.pre??=new Element();}
}
const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
const calculator=elements['maths-calculator'],lab=id=>elements['lab-'+id];
const headings=[...maths.matchAll(/<h3 id="(maths-[^"]+)"><span class="maths-index">([^<]+)<\/span>([^<]+)<\/h3>/g)];
for(const [,id,number,title] of headings){
  elements[id].id=id;
  elements[id].querySelector('.maths-index').textContent=number;
  elements[id].lastChild={textContent:title};
}
globalThis.document={getElementById:id=>elements[id],createElement:()=>new Element()};
globalThis.Option=class {constructor(name,i){this.value=String(i);}};
let pending;
globalThis.self={};
await import('../../js/research/worker.js');
globalThis.Worker=class {
  constructor(url){assert.equal(url.pathname.endsWith('/js/research/worker.js'),true);}
  postMessage(data){
    self.postMessage=result=>this.onmessage({data:structuredClone(result)});
    pending=self.onmessage({data:structuredClone(data)});
  }
  terminate(){}
};
lab('mode').value='transport';
const snapshot={scene:{fixtures:[]},site:{longitudeDeg:37.7752,latitudeDeg:55.861,elevationM:0,target:'polaris',
  date:'2026-01-10',minute:720,opticalDepth:.05}};
initAnalysis(()=>snapshot);
assert.equal(lab('json').value,'');
await elements['maths-open'].click();
assert.equal(calculator.open,true);
await calculator.ontoggle();
const linked=new Set();
assert.match(lab('source').textContent,/Synthetic/);
for(const mode of ['transport','field','uncertainty','optimize','benchmark']){
  lab('mode').value=mode;
  lab('mode').onchange();
  for(const link of lab('equations').children.slice(1)){
    assert.ok(link.title&&link.textContent);
    linked.add(link.href);
  }
  lab('n').value='4';lab('n').valueAsNumber=4;lab('n').checkValidity=()=>true;
  await lab('n').onchange();
  await lab('run').click();
  await pending;
  assert.match(lab('status').textContent,/Complete/);
  assert.equal(lab('raw').hidden,false);
  assert.equal(lab('download').textContent,'Export run');
}
assert.equal(linked.size,12);
assert.deepEqual(linked,new Set(headings.map(([,id])=>'#'+id)));
snapshot.scene=map;
calculator.open=false;
await calculator.ontoggle();
calculator.open=true;
await calculator.ontoggle();
assert.equal(lab('download').textContent,'Export run');
await lab('current').click();
assert.equal(JSON.parse(lab('json').value).scene.lamps.length,2);
lab('json').oninput();
await lab('run').click();
assert.match(lab('status').textContent,/Apply/);
