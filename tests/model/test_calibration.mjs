import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolvePhotometry, referenceIntensityCd, directHorizontalLuxAt } from '../../js/model/ground-photometry.js';
import { previewFixture } from '../../js/model/atlas-preview-physics.js';
import { exampleScene, exportScene, readScene, replayScene, sceneResults } from '../../js/model/installation.js';
import { surfaceGlow, MOUNTED_SKY } from '../../js/model/surface-sky.js';
import { makeStudy } from '../../js/research/study.js';
import { solve } from '../../js/research/transport.js';
import { initInspector } from '../../js/ui/atlas-inspector.js';

const close=(actual,expected,tol=1e-10)=>assert.ok(Math.abs(actual-expected)<=tol*Math.max(Math.abs(expected),1e-15),
  actual+' differs from '+expected);
const observing={latitudeDeg:0,longitudeDeg:0,elevationM:0,target:'polaris',date:'2026-01-10',minute:720,opticalDepth:.05};
const scene={...exampleScene(),skyModel:MOUNTED_SKY,surfaces:[]};
const lamp={...scene.fixtures[0],heightM:8,lat:.0002,lon:0};
const directReference={radiusM:5,separationM:7,lux:8.2};
const calibrated={...lamp,directReference};
const resolved=resolvePhotometry(calibrated);
const cd=8.2*74**1.5/7;
close(referenceIntensityCd(directReference),cd);
close(resolved.ufr*resolved.efficacyLmW*lamp.wattage,lamp.wattage*lamp.efficacyLmW*lamp.ufr);
assert.equal(resolved.downExponent,0);
assert.equal(calibrated.ufr,lamp.ufr);
assert.equal(resolvePhotometry(resolved),resolved);
for(const reference of [null,{},...['lux','separationM','radiusM'].flatMap(k=>[-1,NaN,Infinity,'1'].map(v=>({...directReference,[k]:v}))),
  {...directReference,lux:0},{...directReference,separationM:0},{...directReference,lux:1e6}]){
  assert.throws(()=>resolvePhotometry({...lamp,directReference:reference}));
}
const flux=resolved.wattage*resolved.efficacyLmW*(1-resolved.ufr);
close(flux,2*Math.PI*cd);
close(directHorizontalLuxAt({radiusM:5,lampHeightM:8,receiverHeightM:1,downwardLm:flux,exponent:0}),8.2);
close(directHorizontalLuxAt({radiusM:20,lampHeightM:8,receiverHeightM:1,downwardLm:flux,exponent:0}),cd*7/449**1.5);
const trace=previewFixture(calibrated);
close(trace.fluxBudget.downwardLm,flux);
close(trace.directLuxAt(0),cd/64);
close(trace.directLuxAt(20),cd*8/464**1.5);
close(previewFixture({...calibrated,dim:.5},[],.6).directLuxAt(20),trace.directLuxAt(20)*.3);
close(previewFixture({...calibrated,enabled:false}).directLuxAt(0),0);
scene.fixtures=[calibrated];
const target={altitudeDeg:40,azimuthDeg:140};
const result=sceneResults(scene,observing,target,.05);
const underLamp=sceneResults(scene,{...observing,latitudeDeg:lamp.lat},target,.05);
close(underLamp.groundLux,trace.directLuxAt(0));
assert.ok(result.groundLux < underLamp.groundLux);
close(result.contributions[0].horizontalDistanceM,22.114855,1e-6);
close(result.groundLux,trace.directLuxAt(result.contributions[0].horizontalDistanceM));
close(sceneResults(scene,{...observing,latitudeDeg:lamp.lat,h_observer:1},target,.05).groundLux,cd/49);
close(result.skyWm2sr,sceneResults({...scene,fixtures:[lamp]},observing,target,.05).skyWm2sr);
close(sceneResults(scene,observing,target,.05,{...lamp,z_ground:1}).groundLux,cd/49);
assert.equal(sceneResults(scene,observing,target,.05,{...lamp,z_ground:8}).groundLux,null);
const study=makeStudy(scene,observing);
study.scene.receivers=[[...study.scene.lamps[0].p.slice(0,2),0]];
study.scene.atmosphere.rayleigh=study.scene.atmosphere.aerosol=0;
close(solve(study.scene).lux[0],underLamp.groundLux);
const measuredBackgrounds={confirmed:false,inputs:{reference:'',comparison:'',referenceSkyRate:'',comparisonSkyRate:'',referenceExposureS:'',comparisonExposureS:''}};
const project=exportScene({scene,observing,measuredBackgrounds});
close(project.results.groundLux,result.groundLux);
assert.equal(project.models.sky,MOUNTED_SKY);
assert.equal(project.models.ground,'direct-reference/1');
const restored=readScene(JSON.parse(JSON.stringify(project)));
assert.deepEqual(restored.scene,scene);
assert.deepEqual(replayScene(restored),project.results);
const invalid=structuredClone(project);
invalid.scene.fixtures[0].directReference.lux=-1;
assert.throws(()=>readScene(invalid));
const mounted=(lamp,options={})=>surfaceGlow([lamp],observing,90,0,[],{transportVersion:MOUNTED_SKY,...options});
assert.match(mounted({...lamp,lat:0}).reason,/point lamp/);
assert.equal(mounted({...lamp,lat:0},{opticalDepth:0}).radianceWm2sr,0);
close(mounted(lamp).radianceWm2sr,mounted(lamp,{subdivisions:4096}).radianceWm2sr,1e-6);

const site={latitudeDeg:55.862,longitudeDeg:37.774};
const reflected={...exampleScene(),skyModel:MOUNTED_SKY};
const previous = exportScene({scene:{...reflected,skyModel:'surface-glow/3-mounted'},observing,measuredBackgrounds});
assert.equal(previous.settings.quadrature,'two-node Gauss, shifted log distance for direct light');
assert.equal(readScene(previous).scene.skyModel,'surface-glow/3-mounted');
assert.deepEqual(replayScene(readScene(previous)),previous.results);
assert.equal(project.models.sky,'surface-glow/4-mounted');
assert.match(project.settings.quadrature,/paired surface cells/);
reflected.fixtures[0].ufr=0;
const predict=(s,t=target)=>sceneResults(s,site,t,.05);
const total=predict(reflected);
assert.ok(total.contributions[0].skyWm2sr>0);
for(const c of total.contributions){
  const alone=predict({...reflected,fixtures:reflected.fixtures.filter(f=>f.id===c.id)});
  close(c.skyWm2sr,alone.skyWm2sr);
  close(c.groundLux,alone.groundLux);
  close(c.skyFraction,c.skyWm2sr/total.skyWm2sr);
}
for(const metric of ['skyWm2sr','groundLux']){
  close(total.contributions.reduce((sum,c)=>sum+c[metric],0),total[metric]);
  close(predict({...reflected,fixtures:[...reflected.fixtures].reverse()})[metric],total[metric]);
}
const dark=predict({...reflected,dim:0});
assert.ok(dark.contributions.every(c=>c.skyWm2sr===0 && c.groundLux===0 && c.skyFraction===null));
const low=predict(reflected,{...target,altitudeDeg:9});
assert.ok(low.contributions.every(c=>c.skyWm2sr===null && c.skyFraction===null && c.groundLux>0));
const legacy=predict({...reflected,skyModel:undefined,surfaces:undefined});
assert.deepEqual(legacy.contributions.map(c=>c.skyFraction),[0,1]);

const html=readFileSync('web/index.html','utf8');
const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>[id,{
  querySelector:()=>({}),addEventListener(){},hidden:true,
  setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];}, focus(){this.focused=true;}
}]));
globalThis.document={getElementById:id=>elements[id],querySelector:s=>elements[s.slice(1)],addEventListener(){}};
let changes=0;
const inspector=initInspector({},()=>changes++);
inspector.setLamp({...lamp,position:[3,7]},1,true);
assert.equal(elements['inspector-title'].textContent,lamp.id);
assert.equal(elements['inspector-location'].textContent,'Local grid · x 3 m · y 7 m');
inspector.setLamp(lamp);
assert.equal(elements['inspector-title'].textContent,lamp.id);
const fx=id=>elements['fx-'+id];
fx('lux').valueAsNumber=8.2;
fx('radius').valueAsNumber=5;
fx('gap').valueAsNumber=7;
fx('apply').onclick();
assert.deepEqual(lamp.directReference,directReference);
assert.ok(fx('edit-watt').disabled&&fx('edit-ufr').disabled);
fx('lux').valueAsNumber=NaN;
fx('apply').onclick();
assert.equal(fx('lux')['aria-invalid'],'true');
assert.ok(fx('lux').focused);
assert.equal(changes,1);
assert.equal(lamp.directReference.lux,8.2);
fx('reset').onclick();
assert.equal(fx('lux')['aria-invalid'],undefined);
assert.equal(changes,2);
assert.ok(!lamp.directReference&&!fx('edit-watt').disabled&&!fx('edit-ufr').disabled);
