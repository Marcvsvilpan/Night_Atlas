import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {directHorizontalLuxAt,resolvePhotometry} from '../../js/model/ground-photometry.js';
import {receiverBinIlluminance} from '../../js/model/observer-illuminance.js';
import {lampIntensityWsr} from '../../js/model/building-light-transport.js';
import {surfaceGlow} from '../../js/model/surface-sky.js';
import {emptyGeometry,toEnu} from '../../js/model/scene-geometry.js';
const sourcePath='docs/field/observations/2026-11-troparyovo-leninsky/record.md';
const source=readFileSync(sourcePath,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const directory='docs/research/2026-12-11-field-engine';
function table(site,section) {
 const part=source.split('\n## ').find(s=>s.startsWith(site+' · '+section+' ·'));
 if(!part)throw new Error('Source table absent');
 const rows=part.split('\n').filter(s=>/^\| (E\d\d|2026)/.test(s)).map(s=>s.split('|').slice(1,-1).map(v=>v.trim()));
 if(rows.length!==6)throw new Error('Expected six exposures');
 return rows;
}
const numbers=s=>[...s.replaceAll('−','-').matchAll(/-?\d+(?:\.\d+)?/g)].map(m=>Number(m[0]));
const average=a=>a.reduce((s,x)=>s+x,0)/a.length;
const metrics=rows=>{const e=rows.map(r=>r.errorLx);return {biasLx:average(e),maeLx:average(e.map(Math.abs)),rmseLx:Math.sqrt(average(e.map(x=>x*x))),maxAbsoluteErrorLx:Math.max(...e.map(Math.abs))};};
const assumptions={
 authorization:'User authorized documented Night Atlas defaults on 11 December 2026; predictions are conditional.',
 lamp:{wattage:120,efficacyLmW:130,luminousFluxLm:15600,ufr:.14,downwardLm:13416,dim:1,downExponent:1.7,source:'js/ui/app.js default new fixture; js/model/atlas-preview-physics.js; js/model/ground-photometry.js'},
 scene:{groundWidthM:8,groundLengthM:8,groundBearingDeg:0,groundSource:'Assumed square beneath lamp; dimensions from js/model/installation.js default pavement.',troparyovoReflectance:.08,leninskyReflectance:.2,leninskyReflectanceSource:'Assumed default pavement reflectance; unmeasured at Leninsky.',shielding:'Unobstructed calculation; tree optical depth and geometry were not recorded.',otherLamps:'Only the named lamp is included; no complete surrounding-lamp inventory.',receiver:'Horizontal upward-facing sensor; heights and offsets from field log.'},
 sky:{opticalDepth:.22,wavelengthNm:555,slabHeightM:8000,observerHeightM:1,source:'Optical depth and receiver height from field log; monochromatic surface-glow/2-field convention.',bandCompatibility:'555 nm lamp contribution cannot establish total 500–600 nm sky radiance.',background:'No total-sky prediction: independently specified natural, lunar and regional backgrounds and spectral response are absent.'},
 sensitivity:{outputFactors:[.5,1,1.5],meaning:'Exploratory multipliers around the authorized default; not measured bounds or confidence intervals; no fitting.'}
};
const cases=[];
for(const [site,latitudeDeg,longitudeDeg,date,lampId] of [['Troparyovo',55.6525,37.464,'2026-11-29','LP-TRP-04'],['Leninsky',55.682,37.535,'2026-11-30','LEN-01']]) {
 const acquisition=table(site,'Table 1'),ground=table(site,'Table 3b'),geometry=table(site,'Table 2'),sky=table(site,'Table 3a');
 for(let i=0;i<6;i++) {
  const g=ground[i],a=acquisition[i],radiusM=i%2?20:5;
  const [altitudeDeg,azimuthDeg]=numbers(geometry[i][2]);
  const midpoint=a[5].split(' / ')[0];
  const record={id:g[0],site,pair:'P'+(Math.floor(i/2)+1),state:i%2?'A':'B',timestamp:date+'T'+midpoint+'Z',latitudeDeg,longitudeDeg,radiusM,lampHeightM:8,receiverHeightM:1,altitudeDeg,azimuthDeg,opticalDepth:.22,
   ground:{observable:site==='Troparyovo'?'direct illuminance':'total illuminance',units:'lx',measured:Number(g[3]),standardUncertainty:Number(g[4]),historicalPrediction:Number(g[2])},
   sky:{observable:'total sky radiance',units:'W m^-2 sr^-1',measured:numbers(sky[i][site==='Troparyovo'?3:4])[0]*1e-6,standardUncertainty:numbers(sky[i][site==='Troparyovo'?4:5])[0]*1e-6},
   scene:{lampId,lampLocalM:[0,0,8],receiverLocalM:[radiusM,0,1],surfaceReflectance:site==='Troparyovo'?.08:.2}};
  cases.push(record);
 }
}
const predictions=[];
for(const c of cases) {
 const frame=emptyGeometry({latitudeDeg:c.latitudeDeg,longitudeDeg:c.longitudeDeg});
 const lamp={id:c.scene.lampId,lon:c.longitudeDeg,lat:c.latitudeDeg,heightM:8,wattage:120,efficacyLmW:130,ufr:.14,dim:1};
 const surfaces=[{kind:'ground',lon:lamp.lon,lat:lamp.lat,widthM:8,lengthM:8,bearingDeg:0,reflectance:c.scene.surfaceReflectance,source:assumptions.scene.groundSource}];
 frame.rectangles=surfaces;
 const receiver={positionM:c.scene.receiverLocalM,normal:[0,0,1]};
 const powerLamp={...lamp,position:[0,0,8],powerW:15600/683};
 const directLux=directHorizontalLuxAt({radiusM:c.radiusM,lampHeightM:8,receiverHeightM:1,downwardLm:13416});
 const total=receiverBinIlluminance(frame,[powerLamp],surfaces,receiver,0,1,16,lampIntensityWsr);
 if(Math.abs(total.directLux/directLux-1)>1e-12)throw new Error('Ground modules disagree');
 const predictedLx=c.site==='Troparyovo'?directLux:total.directLux+total.reflectedLux;
 const predictedWithExtinction=receiverBinIlluminance(frame,[powerLamp],surfaces,receiver,.22/8000,1,16,lampIntensityWsr);
 const n=6378137/Math.sqrt(1-6.69437999014e-3*Math.sin(c.latitudeDeg*Math.PI/180)**2);
 const lon=c.longitudeDeg+Math.asin(c.radiusM/(n*Math.cos(c.latitudeDeg*Math.PI/180)))*180/Math.PI;
 const observing={latitudeDeg:c.latitudeDeg,longitudeDeg:lon,z_ground:0,h_observer:1};
 const enu=toEnu(lon,c.latitudeDeg,0,frame.frame);
 if(Math.abs(enu[0]-c.radiusM)>1e-5)throw new Error('Station conversion inconsistent');
 const runs=[];
 for(const [cells,subdivisions] of [[8,512],[16,512],[16,1024],[16,2048]]) {
  const r=surfaceGlow([lamp],observing,c.altitudeDeg,c.azimuthDeg,surfaces,{opticalDepth:.22,cells,subdivisions,sceneGeometry:frame,transportVersion:'surface-glow/2-field'});
  if(r.reason||!Number.isFinite(r.radianceWm2sr))throw new Error(c.site+' '+c.id+': '+r.reason);
  runs.push({cells,subdivisions,lampRadianceWm2sr:r.radianceWm2sr,directWm2sr:r.paths.direct,groundWm2sr:r.paths.ground});
 }
 const fine=runs.at(-1),relative=(a,b)=>Math.abs(a-b)/Math.abs(b);
 const prediction={site:c.site,id:c.id,pair:c.pair,state:c.state,observable:c.ground.observable,measuredLx:c.ground.measured,predictedLx,errorLx:predictedLx-c.ground.measured,relativeErrorPercent:100*(predictedLx-c.ground.measured)/c.ground.measured,directLux,reflectedLux:total.reflectedLux,withAtmosphericExtinctionLux:predictedWithExtinction.directLux+predictedWithExtinction.reflectedLux,
  sensitivity:assumptions.sensitivity.outputFactors.map(f=>({outputFactor:f,predictedLx:f*predictedLx,errorLx:f*predictedLx-c.ground.measured})),
  sky:{lampRadianceWm2sr:fine.lampRadianceWm2sr,measuredTotalWm2sr:c.sky.measured,predictedTotalWm2sr:null,totalErrorWm2sr:null,unavailableReason:assumptions.sky.background+' '+assumptions.sky.bandCompatibility,runs,relativeSurfaceAndPathRefinement:relative(runs[0].lampRadianceWm2sr,fine.lampRadianceWm2sr),relativeSurfaceRefinement:relative(runs[0].lampRadianceWm2sr,runs[1].lampRadianceWm2sr),relativePathRefinement:relative(runs[2].lampRadianceWm2sr,fine.lampRadianceWm2sr),convergenceTolerance:.005,converged:relative(runs[0].lampRadianceWm2sr,fine.lampRadianceWm2sr)<=.005&&relative(runs[2].lampRadianceWm2sr,fine.lampRadianceWm2sr)<=.005},
  sceneInput:{lamp,observing,geometry:frame,receiver,altitudeDeg:c.altitudeDeg,azimuthDeg:c.azimuthDeg,opticalDepth:.22},
  provenance:'Fresh production-module calculation; original prediction columns were not used as model inputs.'};
 predictions.push(prediction);
 console.log(c.site+' '+c.id+': '+predictedLx.toFixed(6)+' lx; residual '+prediction.errorLx.toFixed(6)+' lx');
}
const summaries=['Troparyovo','Leninsky'].map(site=>{
 const rows=predictions.filter(r=>r.site===site);
 const pairs=[0,2,4].map(i=>{const dp=rows[i+1].predictedLx-rows[i].predictedLx,dy=rows[i+1].measuredLx-rows[i].measuredLx;return {id:rows[i].pair,predictedChangeLx:dp,measuredChangeLx:dy,errorLx:dp-dy};});
 return {site,observable:rows[0].observable,...metrics(rows),pairs,changeMetrics:metrics(pairs),sensitivity:assumptions.sensitivity.outputFactors.map(outputFactor=>({outputFactor,...metrics(rows.map(r=>({errorLx:r.predictedLx*outputFactor-r.measuredLx})))}))};
});
const directCases=cases.filter(c=>c.ground.observable==='direct illuminance');
const transfers=[5,20].map(radiusM=>{
 const train=directCases.filter(c=>c.radiusM===radiusM);
 const test=directCases.filter(c=>c.radiusM!==radiusM);
 const separationM=train[0].lampHeightM-train[0].receiverHeightM;
 const directReference={radiusM,separationM,lux:average(train.map(c=>c.ground.measured))};
 const f=resolvePhotometry({...assumptions.lamp,directReference});
 const downwardLm=f.wattage*f.efficacyLmW*(1-f.ufr);
 const predict=(c,flux,exponent)=>directHorizontalLuxAt({radiusM:c.radiusM,lampHeightM:c.lampHeightM,
   receiverHeightM:c.receiverHeightM,downwardLm:flux,exponent});
 const nominal=c=>predict(c,assumptions.lamp.downwardLm,assumptions.lamp.downExponent);
 const scale=directReference.lux/nominal(train[0]);
 const score=prediction=>{
   const rows=test.map(c=>{
     const predictedLx=prediction(c);
     return {id:c.id,predictedLx,measuredLx:c.ground.measured,errorLx:predictedLx-c.ground.measured};
   });
   return {rows,...metrics(rows)};
 };
 return {site:train[0].site,calibration:train.map(c=>c.id),directReference,testRadiusM:test[0].radiusM,
   defaultLamp:score(nominal),scaledCosine:score(c=>scale*nominal(c)),
   uniform:score(c=>predict(c,downwardLm,f.downExponent))};
});
const files=[sourcePath,'scripts/research/field-engine-validation.mjs','js/ui/app.js','js/model/installation.js','js/model/ground-photometry.js','js/model/observer-illuminance.js','js/model/building-light-transport.js','js/model/surface-sky.js','js/model/observing-model.js','js/model/scene-geometry.js','js/model/scene-geometry-adapters.js','js/model/atlas-utils.js','js/model/lamp-output.js'];
const result={schema:'night-atlas-field-engine/1',createdAt:new Date().toISOString(),reference:'Field readings accepted as reference observations.',sourceHashes:Object.fromEntries(files.map(p=>[p,sha(readFileSync(p))])),assumptions,cases,predictions,summaries,transfers,limitations:['These are conditional predictions using default lamp photometry, not recovered field scene files.','Tree shielding and additional luminaires have no quantitative input geometry.','Leninsky predicted total includes direct light and modeled ground reflection only; omitted surrounding light remains part of the measurement residual.','Total-sky error cannot be calculated without compatible spectral and independently specified background inputs.','Field records and historical prediction columns remain unchanged.']};
const path=directory+'/conditional-results.json';
if(process.argv.includes('--check')) {const saved=JSON.parse(readFileSync(path));delete saved.createdAt;const comparable={...result};delete comparable.createdAt;if(JSON.stringify(saved)!==JSON.stringify(comparable))throw new Error('Stale conditional field results');}
else {mkdirSync(directory,{recursive:true});writeFileSync(path,JSON.stringify(result,null,2)+'\n');}
const report = [
 '# Conditional field comparison',
 'These predictions execute the current production model against the existing observation records. Lamp output and missing scene properties use the documented assumptions in [conditional-results.json](conditional-results.json); they are not measured field inputs. The first table uses the original assumptions without fitting. A separate comparison below uses one station for calibration.',
 '| Site | Endpoint | Bias (lx) | MAE (lx) | RMSE (lx) | Station-change MAE (lx) |',
 '| --- | --- | --- | --- | --- | --- |',
 ...summaries.map(s=>`| ${s.site} | ${s.observable} | ${s.biasLx.toFixed(3)} | ${s.maeLx.toFixed(3)} | ${s.rmseLx.toFixed(3)} | ${s.changeMetrics.maeLx.toFixed(3)} |`),
 '',
 'These errors do not demonstrate close agreement under the assumed inputs. They cannot isolate model error from incorrect lamp assumptions, missing light sources or unrecorded shielding. Historical table predictions are not fresh predictions from this run.',
 'Sky radiance remains unvalidated: the modeled local-lamp contribution at 555 nm and the measured total sky radiance over 500–600 nm are different observables. No total-sky accuracy percentage is calculated.',
 '## Direct light at a second distance',
 'At Troparyovo we used the mean of three displayed readings at one distance to estimate lamp intensity. We then tested the prediction against the three readings at the other distance. We repeated this with the stations reversed. The scaled cosine model keeps the original exponent of 1.7. Uniform intensity sets the exponent to zero. Both calibrated models assume the same lamp output throughout.',
 '| Reference (m) | Test (m) | Test mean (lx) | Uniform prediction (lx) | Default MAE (lx) | Scaled cosine MAE (lx) | Uniform MAE (lx) |',
 '| --- | --- | --- | --- | --- | --- | --- |',
 ...transfers.map(t=>'| '+[t.directReference.radiusM,t.testRadiusM,...[average(t.uniform.rows.map(r=>r.measuredLx)),t.uniform.rows[0].predictedLx,t.defaultLamp.maeLx,t.scaledCosine.maeLx,t.uniform.maeLx].map(x=>x.toFixed(3))].join(' | ')+' |'),
 '',
 'These are retrospective comparisons at one lamp on one night. Both distances were visible during model development. Readings were rounded upward to 0.1 lx and the farther location had tree cover. The default model is closer at 20 m. Treat the simplified model as a conditional estimate and check it at a new site. Leninsky reports total light, so it cannot calibrate the direct component.',
 '## Assumptions and remaining evidence',
 ...result.limitations.map(s=>'- '+s),
 '',
 'To replace the assumptions, retain original measurement files, instrument calibration and spectral/angular response, actual lamp photometry and operating state, saved building and surface geometry, receiver positions and timestamps. Resolve the recorded Leninsky celestial-geometry discrepancy before using that geometry for validation.',
 'Run `npm run research:field` to regenerate this report and its JSON, or `npm run research:field -- --check` to verify both without rewriting them. Numerical convergence is checked separately from field agreement.'
].join('\n\n').replaceAll('|\n\n|','|\n|')+'\n';
const reportPath=directory+'/REPORT.md';
if(process.argv.includes('--check')) {
 if(readFileSync(reportPath,'utf8')!==report) throw new Error('Stale conditional field report');
} else writeFileSync(reportPath,report);
console.table(summaries.map(({site,biasLx,maeLx,rmseLx,changeMetrics})=>({site,biasLx,maeLx,rmseLx,changeMaeLx:changeMetrics.maeLx})));

if(predictions.some(p=>!p.sky.converged)) process.exitCode=1;
