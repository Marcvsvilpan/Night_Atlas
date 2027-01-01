import { solve,check,integrateSky,exchange,atmosphere } from './transport.js';
import { uncertainty,optimize } from './statistics.js';
import { fieldStudy } from './field.js';
import { revision } from './revision.js';
import { observerPosition, toEnu } from '../model/scene-geometry.js';
import { geometryForScene,rectanglePatch } from '../model/scene-geometry-adapters.js';
import { directHorizontalLuxAt, resolvePhotometry } from '../model/ground-photometry.js';
import { effectiveDim } from '../model/lamp-output.js';
import { selectedUtc } from '../model/installation.js';
import { TARGETS,observingGeometry } from '../model/observing-model.js';
export const version='night-atlas-analysis/1';

export function makeStudy(scene,site) {
  const utc=selectedUtc(site);
  const target=observingGeometry(site,utc,TARGETS[site.target]).target;
  const geometry=geometryForScene(scene,site);
  const origin=observerPosition(geometry,site);
  const frame=geometry.frame;
  const lamps=scene.fixtures.map(f=>{
    const l=resolvePhotometry(f,scene.skyModel);
    const z=(l.z_ground??0)+l.heightM;
    const [x,y]=toEnu(l.lon,l.lat,z,frame);
    return {id:l.id,...(l.downExponent !== undefined ? {downExponent:l.downExponent}:{}),
      ...(f.directReference?{sourceReading:{...f.directReference}}:{}),p:[x,y,z-frame.originHeightM],wattage:l.wattage,efficacyLmW:l.efficacyLmW,
      dim:effectiveDim(l,scene.dim),ufr:l.ufr,tiltDeg:0,yawDeg:0};
  });
  const patches=geometry.rectangles.map(r=>{
    const patch=rectanglePatch(r,frame);
    const [x,y]=toEnu(r.lon,r.lat,frame.originHeightM,frame);
    return {...patch,center:[x,y,patch.center[2]]};
  });
  const tau=site.opticalDepth;
  return {version, source:scene.source, utc, target:site.target, samples:64,seed:713,
    assumptions:'Illustrative independent uniform ranges. Shared errors within each group. Replace with documented distributions before inference.',
    ranges:{output:{efficacy:[.9,1.1]},mounting:{heightM:[-.25,.25]},upward:{upward:[.8,1.2]},air:{depth:[.85,1.15]}},
    scene:{origin,geometry:{...geometry,rectangles:[]},lamps,patches,receivers:[origin.slice()],terrain:[],foliage:[],
      directions:[{azimuth:target.azimuthDeg,altitude:target.altitudeDeg,weight:1}],
      atmosphere:{rayleigh:tau*.6,aerosol:tau*.4,alpha:1.3,albedo:1,molecularHeight:8000,aerosolHeight:1200,clouds:[]},
      band:'555 nm line',bins:[{nm:555,weight:1,filter:1,qe:.7}],
      detector:{areaM2:.01,seconds:1,coneDeg:1,rings:3},
      grid:{steps:48,rings:8,sectors:32,orders:2,patchSteps:2,airSteps:2,radius:100,top:8000,maxRange:30000}},
    designs:[1,.8,.6,.4].map(f=>({name:Math.round(f*100)+'% output',factors:lamps.map(()=>f)})),
    limits:[[1,30]],epsilon:.05,observations:[]};
}

export function demoStudy(){
  const site={longitudeDeg:0,latitudeDeg:50,elevationM:0,target:'polaris',date:'2026-01-10',minute:720,opticalDepth:.05};
  const s=makeStudy({source:'Synthetic example, no field measurements',fixtures:[],dim:1},site);
  s.scene.lamps=[{id:'Demo',p:[8,0,10],wattage:100,efficacyLmW:110,dim:1,ufr:.06}];
  s.scene.patches=[{center:[8,0,0],normal:[0,0,1],across:[1,0,0],along:[0,1,0],widthM:6,lengthM:6,reflectance:.2}];
  s.scene.bins=[{nm:450,weight:.2,filter:.8,qe:.6},{nm:555,weight:.5,filter:1,qe:.8},{nm:630,weight:.3,filter:.9,qe:.7}];
  s.scene.band='Synthetic 450/555/630 nm';
  s.scene.receivers=[[0,0,0],[4,0,0],[0,6,0]];
  s.limits=[[4,42],[8,50],[3,40]];
  s.designs.forEach((d,i)=>d.factors=[1-i*.2]);
  s.ranges.material={reflectance:[.8,1.2]};
  s.measurement={units:'lx',response:'CIE photopic, horizontal',instrument:'Synthetic',datum:'local_assumed',utc:s.utc,calibration:'Synthetic training example'};
  s.observations=[12.3,29.5,8.2].map((measured,index)=>({...s.measurement,role:index?'evaluation':'calibration',
    index,quantity:'local',session:'synthetic-'+index,measured,sigma:1}));
  return s;
}

export function benchmark(study) {
  const tests=[];
  function compare(name,value,reference,absolute=1e-10,relative=1e-8){
    check([value,reference,absolute,relative].every(Number.isFinite)&&absolute>=0&&relative>=0,'Invalid benchmark');
    const error=Math.abs(value-reference);
    tests.push({name,value,reference,error,passed:error<=absolute+relative*Math.abs(reference),absolute,relative});
  }
  const s=demoStudy().scene;
  s.lamps[0].p=[0,0,10];s.lamps[0].ufr=0;
  s.atmosphere.aerosol=s.atmosphere.rayleigh=0;s.patches=[];
  const out=solve(s);
  compare('Nadir lux',out.lux[0],11000*2.7/(200*Math.PI));
  compare('Vacuum sky',out.L,0);
  compare('Off-axis field model',out.lux[1],directHorizontalLuxAt({
    radiusM:4,lampHeightM:10,receiverHeightM:0,downwardLm:11000
  }));
  s.lamps[0].p[2]=20;
  compare('Double distance',solve(s).lux[0],out.lux[0]/4);
  compare('Uniform hemisphere',integrateSky(Array.from({length:64},(_,i)=>({L:1,mu:(i+.5)/64}))).irradiance,Math.PI);
  compare('Two patch exchange',exchange([1,0],[[0,.25],[.5,0]],30).total[0],1/(1-.125));
  const profile=atmosphere({rayleigh:.1,aerosol:.02},555);
  let opticalDepth=0;
  for(let i=0;i<10000;i++) opticalDepth+=profile.beta(i+.5);
  compare('Vertical optical depth',-Math.log(profile.transmission([0,0,0],[0,0,10000],10000)),opticalDepth);
  const base=solve(study.scene,true);
  const worstByQuantity={lux:null,radiance:null};
  for(const r of study.references??[]){
    check(r.source && ['lux','radiance'].includes(r.quantity),'Specify independent reference provenance and quantity');
    compare(r.source,r.quantity==='lux'?base.lux[r.index]:base.directions[r.index]?.L,r.value,r.absolute,r.relative);
    worstByQuantity[r.quantity]=Math.max(worstByQuantity[r.quantity]??0, tests.at(-1).error);
  }
  return {tests,passed:tests.every(t=>t.passed),failures:tests.filter(t=>!t.passed).length,
    worstByQuantity,refinement:base.directions};
}

export async function run(study,mode) {
  check(study.version===version,'Unsupported study version');
  const methods={transport:s=>solve(s.scene,true), uncertainty, optimize, field:fieldStudy, benchmark};
  check(Object.hasOwn(methods,mode),'Invalid analysis mode');
  if(mode==='field') check(study.observations.length,'Load independent measurements or use the synthetic example.');
  const result=methods[mode](study);
  const sha256=await fingerprint(new TextEncoder().encode(JSON.stringify(study)));
  JSON.stringify(result,(_,v)=>{check(typeof v!=='number'||Number.isFinite(v),'Non-finite model result');return v;});
  return {study,mode,revision,sha256,result};
}

export async function fingerprint(bytes) {
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
