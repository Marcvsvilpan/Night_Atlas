import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { directHorizontalLuxAt, resolvePhotometry } from '../../js/model/ground-photometry.js';
import { exportScene, readScene, replayScene } from '../../js/model/installation.js';
import { MOUNTED_SKY } from '../../js/model/surface-sky.js';
import { catalogueLux, singleLampComparison } from './estimate.js';
import { intensity } from './intensity.js';

const local = name => new URL(name,import.meta.url);
const read = name => JSON.parse(readFileSync(local(name),'utf8'));
const emit = (file,data) => {
  if (process.argv.includes('--write')) writeFileSync(local(file), JSON.stringify(data,null,2)+'\n');
  else assert.deepEqual(read(file),JSON.parse(JSON.stringify(data)));
};
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-8, x+' differs from '+y);
const catalogue = read('catalogue.json');
assert.deepEqual(intensity,catalogue.table);
for(const [i,[angle,a,b,c]] of intensity.entries()) {
  assert.ok(a>=0 && a<=b && b<=c && (i===0 || angle>intensity[i-1][0]));
}
for (const args of [[0,7],[-1,7],[20,0],[20,-1],[Infinity,1],[1,NaN],[1000,7]]) {
  assert.equal(catalogueLux(...args),null);
}
close(catalogueLux(5,7).median,10.73324994);
close(catalogueLux(20,7).median,.28999703);
close(catalogueLux(10,14).median*4,catalogueLux(5,7).median);
const data = read('../../docs/research/2026-12-11-field-engine/conditional-results.json');
const record = 'docs/field/observations/2026-11-troparyovo-leninsky/record.md';
const hash = createHash('sha256').update(readFileSync(local('../../'+record))).digest('hex');
assert.equal(hash,data.sourceHashes[record]);
assert.equal(data.cases.length,12);
const mean = a => a.reduce((s,v)=>s+v,0)/a.length;
const score = (rows,key) => {
  const err = rows.map(r=>r[key]-r.observed);
  const mae = mean(err.map(Math.abs));
  return { n:rows.length,mae,bias:mean(err),rmse:Math.sqrt(mean(err.map(x=>x*x))),
    nmaePct:100*mae/mean(rows.map(r=>r.observed)) };
};
const bySite = {};
for (const c of data.cases) {
  const p = data.predictions.find(x=>x.id===c.id && x.site===c.site);
  const gap = c.lampHeightM-c.receiverHeightM;
  assert.equal(gap,7);
  const nominal=directHorizontalLuxAt({...c,downwardLm:data.assumptions.lamp.downwardLm});
  close(nominal,p.predictedLx);
  close(p.reflectedLux,0);
  (bySite[c.site] ??= []).push({id:c.id,pair:c.pair,r:c.radiusM,observed:c.ground.measured,
    nominal,catalogue:catalogueLux(c.radiusM,gap).median});
}
const field={};
for(const [site,rows] of Object.entries(bySite)) {
  assert.equal(rows.length,6);
  const compare = a=>({nominal:score(a,'nominal'),catalogue:score(a,'catalogue')});
  const byRadius = {};
  for(const r of [5,20]){
    const a=rows.filter(v=>v.r===r);
    assert.equal(a.length,3);
    byRadius[r]={meanObserved:mean(a.map(v=>v.observed)),...compare(a)};
  }
  field[site]={quantity:data.cases.find(c=>c.site===site).ground.observable,
    all:compare(rows),byRadius,nearSharePct:50*byRadius[5].nominal.mae/score(rows,'nominal').mae,rows};
}
const direct=bySite.Troparyovo;
assert.equal(field.Troparyovo.quantity,'direct illuminance');
const reference = radiusM=>({radiusM,separationM:7,lux:mean(direct.filter(r=>r.r===radiusM).map(r=>r.observed))});
const baseLamp={...data.predictions.find(p=>p.site==='Troparyovo').sceneInput.lamp,cct:4000,enabled:true};
const otherStation=direct.map(row=>{
  const ref=reference(row.r===5?20:5);
  const lamp=resolvePhotometry({...baseLamp,directReference:ref});
  const uniform=directHorizontalLuxAt({radiusM:row.r,lampHeightM:8,receiverHeightM:1,
    downwardLm:lamp.wattage*lamp.efficacyLmW*(1-lamp.ufr),exponent:lamp.downExponent});
  close(uniform,ref.lux*(Math.hypot(7,ref.radiusM)/Math.hypot(7,row.r))**3);
  const scaled=row.nominal*ref.lux/direct.find(v=>v.r===ref.radiusM).nominal;
  return {...row,ref,uniform,scaled};
});
const folds = {};
for (const r of [5,20,'both']) {
  const test = otherStation.filter(v=>r==='both'||v.r===r);
  folds[r]=Object.fromEntries(['nominal','scaled','uniform'].map(k=>[k,score(test,k)]));
}
const makers=Object.values(catalogue.byExcludedManufacturer);
const pooled = {};
for(const key of ['defaultMaeLx','catalogueMaeLx','fractionInRange']){
  const byRadius=catalogue.radiiM.map((_,i)=>mean(makers.map(m=>m[key][i])));
  pooled[key]={byRadius,mean:mean(byRadius)};
}
const result={sourceHash:hash,field,directStationTransfer:{folds,otherStation},
  manufacturerHoldout:{radii:catalogue.radiiM,pooled}};
emit('results.json',result);

for(const radius of [5,20]){
  const p=data.predictions.find(x=>x.site==='Troparyovo'&&x.id===(radius===5?'E01':'E02'));
  const observing={...p.sceneInput.observing,elevationM:0,target:'pleiades',date:'2026-11-29',
    minute:radius===5?300:310,opticalDepth:.22};
  const scene={skyModel:MOUNTED_SKY,dim:1,kind:'surveyed',source:'LP-TRP-04, November 29 Table 3b. Direct reference mean at 5 m. Geometry reconstructed from local offsets.',
    unknowns:'Reference output state assumed stable. Electrical inputs, upward fraction and colour are defaults. Trees, surrounding lamps and surfaces omitted. Ground comparison only.',
    fixtures:[{...baseLamp,directReference:reference(5)}],surfaces:[]};
  const measuredBackgrounds={confirmed:false,inputs:{reference:'',comparison:'',referenceSkyRate:'',
    comparisonSkyRate:'',referenceExposureS:'',comparisonExposureS:''}};
  const project=exportScene({scene,observing,measuredBackgrounds});
  assert.deepEqual(replayScene(readScene(JSON.parse(JSON.stringify(project)))),project.results);
  const contribution=project.results.contributions[0];
  close(contribution.horizontalDistanceM,radius);
  close(project.results.groundLux,radius===5?reference(5).lux:otherStation.find(v=>v.r===20).uniform);
  assert.equal(singleLampComparison(scene,observing,contribution),null);
  const raw={...scene,fixtures:[baseLamp]};
  close(singleLampComparison(raw,observing,contribution).median,catalogueLux(radius,7).median);
  for(const fix of [{dim:.5},{enabled:false},{id:'missing'}]){
    assert.equal(singleLampComparison({...raw,fixtures:[{...baseLamp,...fix}]},observing,contribution),null);
  }
  emit('Troparyovo-'+radius+'m.json',project);
}
console.table(Object.entries(field).map(([site,v])=>({site,nominalPct:v.all.nominal.nmaePct,
  cataloguePct:v.all.catalogue.nmaePct,nearShare:v.nearSharePct})));
console.log('Direct station transfer',folds,'Manufacturer holdout',pooled);
