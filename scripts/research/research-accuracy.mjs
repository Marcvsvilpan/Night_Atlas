import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { surfaceGlow, MOUNTED_SKY } from "../../js/model/surface-sky.js";
import { emptyGeometry, toEnu } from "../../js/model/scene-geometry.js";
import { directHorizontalLuxAt } from "../../js/model/ground-photometry.js";
import { previewFixture, previewGroundIlluminanceAt } from "../../js/model/atlas-preview-physics.js";
import { directionalGlow, airmass, planningScore } from "../../js/model/observing-model.js";
import { screenObservation } from "../../js/model/observation-astronomy.js";
import { buildingLightTransport, readTransportScene } from "../../js/model/building-light-transport.js";
import { Observer, Horizon } from "../../js/vendor/astronomy-engine.js";
import { syncPublicResearch } from '../site/public-research.mjs';
import { renderAccuracyReport } from "./research-accuracy-report.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = p => readFileSync(resolve(root, p), "utf8");
const out = "docs/research/2026-12-11-numerical-accuracy";
const sourcePath = "docs/field/observations/2026-11-troparyovo-leninsky/record.md";
const source = read(sourcePath);
const sha = s => createHash("sha256").update(s).digest("hex");
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const stats = e => ({ bias: mean(e), mae: mean(e.map(Math.abs)), rmse: Math.sqrt(mean(e.map(x => x*x))), maxAbs: Math.max(...e.map(Math.abs)) });
const relative = (a, b) => Math.abs(a - b) / Math.abs(b);
const checks = [];
function check(name, cases, metric, tolerance, reference, units = "relative") {
  const worst = Math.max(...cases.map(c => c[metric]));
  checks.push({ name, n: cases.length, metric, worst, tolerance, units, passed: Number.isFinite(worst) && worst <= tolerance, reference, cases });
}
function table(site, section) {
  const text = source.split("\n## ").find(s => s.startsWith(site + " · " + section + " ·"));
  if (!text) throw new Error("Missing source table");
  const rows = text.split("\n").filter(s => /^\| E\d\d \|/.test(s)).map(s => s.split("|").slice(1,-1).map(s => s.trim()));
  if (rows.length !== 6) throw new Error("Expected six exposures");
  return rows;
}
const field = ["Troparyovo", "Leninsky"].map(site => {
  const rows = table(site, "Table 3b").map(r => ({ id:r[0], prediction:Number(r[2]), reading:Number(r[3]), standardUncertainty:Number(r[4]) }));
  rows.forEach(r => { r.error = r.prediction-r.reading; });
  const pairs = [0,2,4].map(i => ({ id:"P"+(i/2+1), predictedChange:rows[i+1].prediction-rows[i].prediction, observedChange:rows[i+1].reading-rows[i].reading }));
  pairs.forEach(p => { p.error = p.predictedChange-p.observedChange; });
  return { site, endpoint:site === "Troparyovo" ? "direct illuminance" : "total illuminance", rows, metrics:stats(rows.map(r => r.error)), pairs, changeMetrics:stats(pairs.map(p => p.error)) };
});
const photometry = [];
for (const radiusM of [0,5,20,100]) for (const lampHeightM of [4,8,20]) for (const receiverHeightM of [0,1]) for (const exponent of [0,1,1.7]) {
  const h = lampHeightM-receiverHeightM, downwardLm = 120*130*.86;
  const expected = downwardLm*(exponent+1)*h**(exponent+1)/(2*Math.PI*(radiusM**2+h**2)**((exponent+3)/2));
  const actual = directHorizontalLuxAt({radiusM,lampHeightM,receiverHeightM,downwardLm,exponent});
  photometry.push({radiusM,lampHeightM,receiverHeightM,exponent,actual,expected,relativeError:relative(actual,expected)});
}
check("Direct receiver photometry",photometry,"relativeError",1e-12,"Closed-form cosine-power point-source illuminance; 13,416 downward lm.");
const preview = [];
for (const r of [0,5,20,100]) for (const h of [4,8,20]) for (const dim of [.1,.5,1]) {
  const expected = 120*130*.86*dim*2.7*h**2.7/(2*Math.PI*(r*r+h*h)**2.35);
  const actual = previewGroundIlluminanceAt(r,h,120,130,dim,.14);
  preview.push({r,h,dim,actual,expected,relativeError:relative(actual,expected)});
}
check("Public preview point illuminance",preview,"relativeError",1e-12,"Closed-form reference evaluated independently of the production helper.");
const fixture = {lon:0,lat:0,heightM:10,wattage:120,efficacyLmW:130,ufr:.14};
const R=31.75, diskArea=Math.PI*R*R;
const wall=[{heightM:30,facadeReflectance:0,ring:[[5,-200],[6,-200],[6,200],[5,200],[5,-200]].map(p=>p.map(x=>x/111320))}];
const open = previewFixture(fixture,[],1,{groundRadiusM:R});
const blocked = previewFixture(fixture,wall,1,{groundRadiusM:R});
const expectedOpen=13416*(1-(10/Math.hypot(10,R))**2.7)/diskArea;
let blockedFlux=0;
for(let i=0;i<200000;i++) { const dr=(R-5)/200000,r=5+(i+.5)*dr; blockedFlux+=13416*2.7*10**2.7/(2*Math.PI*(r*r+100)**2.35)*2*Math.acos(5/r)*r*dr; }
const expectedWall=expectedOpen-blockedFlux/diskArea;
check("Disk mean illuminance",[
  {case:"open",actual:open.directMeanLux,expected:expectedOpen,relativeError:relative(open.directMeanLux,expectedOpen)},
  {case:"opaque wall at 5 m",actual:blocked.directMeanLux,expected:expectedWall,relativeError:relative(blocked.directMeanLux,expectedWall)}
],"relativeError",.001,"Exact open-disk flux integral; wall reference subtracts a 200,000-bin independent radial integral of the circular segment.");
const expectedShadow=(R*R*Math.acos(5/R)-5*Math.sqrt(R*R-25))/diskArea;
check("Opaque wall shadow area",[{actual:blocked.shadowedFraction,expected:expectedShadow,absoluteError:Math.abs(blocked.shadowedFraction-expectedShadow)}],"absoluteError",.0002,"Exact circle-segment area divided by disk area.","fraction of disk");
function referenceGlow(distanceM, altitudeDeg, opticalDepth, steps, heightM=0) {
  const el=altitudeDeg*Math.PI/180, vy=Math.cos(el), vz=Math.sin(el), start=heightM/vz, ds=(8000-heightM)/vz/steps;
  const beta=opticalDepth/8000, intensity=15600*.14/(2*Math.PI*683);
  let sum=0;
  for(let i=0;i<=steps;i++) {
    const s=start+i*ds, y=s*vy-distanceM,z=s*vz-heightM,r=Math.hypot(y,z),c=-(y*vy+z*vz)/r;
    const phase=.7*3*(1+c*c)/(16*Math.PI)+.3*(1-.6*.6)/(4*Math.PI*(1+.6*.6-1.2*c)**1.5);
    sum+=(i===0||i===steps?1:i%2?4:2)*intensity/(r*r)*beta*phase*Math.exp(-beta*(r+s));
  }
  return sum*ds/3;
}
const radiance=[];
for(const distanceM of [100,1000,10000]) for(const altitudeDeg of [10,45,90]) {
  const opticalDepth=.05, lamp={...fixture,lon:0,lat:distanceM/111195};
  const actual=directionalGlow([lamp],{latitudeDeg:0,longitudeDeg:0},altitudeDeg,0,{opticalDepth,subdivisions:256}).radianceWm2sr;
  const refined=directionalGlow([lamp],{latitudeDeg:0,longitudeDeg:0},altitudeDeg,0,{opticalDepth,subdivisions:1024}).radianceWm2sr;
  const expected=referenceGlow(distanceM,altitudeDeg,opticalDepth,200000);
  const referenceFine=referenceGlow(distanceM,altitudeDeg,opticalDepth,400000);
  radiance.push({distanceM,altitudeDeg,opticalDepth,actual,refined,expected:referenceFine,relativeError:relative(actual,referenceFine),relativeRefinement:relative(actual,refined),referenceRefinement:relative(expected,referenceFine)});
}
check("Direct sky radiance vs independent integration",radiance,"relativeError",.005,"Composite Simpson integration in metres, 400,000 intervals; same physics, independently implemented integrand.");
check("Independent radiance reference stability",radiance,"referenceRefinement",1e-7,"200,000 versus 400,000 physical path intervals.");
check("Direct sky radiance refinement",radiance,"relativeRefinement",.005,"Production 256 versus 1,024 log-Gauss subdivisions.");
const mountedCases=[];
const originSite={latitudeDeg:0,longitudeDeg:0};
const sceneGeometry=emptyGeometry(originSite);
for(const distanceM of [5,20,100]) for(const altitudeDeg of [10,35,70,90]){
  const lamp={...fixture,lat:distanceM/111195};
  const northM=toEnu(0,lamp.lat,lamp.heightM,sceneGeometry.frame)[1];
  const model=transportVersion=>surfaceGlow([lamp],originSite,altitudeDeg,0,[],{sceneGeometry,transportVersion}).radianceWm2sr;
  const previous=model('surface-glow/2-field'),actual=model(MOUNTED_SKY);
  const expected=referenceGlow(northM,altitudeDeg,.05,800000,lamp.heightM);
  const coarse=referenceGlow(northM,altitudeDeg,.05,400000,lamp.heightM);
  mountedCases.push({northM,altitudeDeg,heightM:lamp.heightM,previous,actual,expected,
    previousError:relative(previous,expected),relativeError:relative(actual,expected),
    referenceRefinement:relative(expected,coarse)});
}
check("Mounted lamp sky radiance",mountedCases,"relativeError",1e-5,"Independent Simpson integration from the exact height crossing, 800,000 intervals. The previous solver uses the same lamp and observer positions.");
check("Mounted lamp reference stability",mountedCases,"referenceRefinement",1e-6,"Difference between 400,000 and 800,000 Simpson intervals.");
const scenePath="docs/benchmarks/transport-v1/synthetic-scene.json";
const scene=readTransportScene(read(scenePath));
const transport=[];
for(const rho of [0,.2,.6]) {
  const input=structuredClone(scene); input.geometry.rectangles[0].reflectance=rho;
  const runs=[8,16,32].map(cells=>buildingLightTransport(input,{cells,subdivisions:cells*32}));
  if(runs.some(r=>r.status!=="supported")) throw new Error("Unsupported benchmark transport");
  for(const endpoint of ["radianceWm2sr","observerLux"]) transport.push({reflectance:rho,endpoint,coarse:runs[0][endpoint],medium:runs[1][endpoint],fine:runs[2][endpoint],relativeError:relative(runs[0][endpoint],runs[2][endpoint]),fineRefinement:relative(runs[1][endpoint],runs[2][endpoint])});
}
check("Surface transport refinement",transport,"relativeError",.005,"Stored synthetic 8 m square scene; default 8×8 / 256 versus 32×32 / 1,024. Convergence is not an independent physical reference.");
const vacuum=structuredClone(scene); vacuum.band.opticalDepth=[0];
const square=buildingLightTransport(vacuum,{cells:32,subdivisions:256});
let expectedIntercept=0;
for(let i=0;i<200000;i++) { const a=(i+.5)*2*Math.PI/200000,r=4/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))); expectedIntercept+=(15600/683)*.86*(1-(10/Math.hypot(10,r))**2.7)/200000; }
check("Surface intercepted power",[{actual:square.bins[0].budget.interceptedW,expected:expectedIntercept,relativeError:relative(square.bins[0].budget.interceptedW,expectedIntercept)}],"relativeError",.001,"Independent angular integral of an 8 m square at 10 m lamp height, no extinction; 200,000 azimuth samples.");
const numbers=s=>[...s.replaceAll("−","-").matchAll(/-?\d+(?:\.\d+)?/g)].map(m=>Number(m[0]));
const geometry=[];
for(const [site,latitudeDeg,longitudeDeg,date] of [["Troparyovo",55.6525,37.464,"2026-11-29"],["Leninsky",55.682,37.535,"2026-11-30"]]) {
  table(site,"Table 2").forEach((r,i)=>{
    const timestamp=date+"T"+["17:00:30","17:10:30","17:25:30","17:35:30","17:50:30","18:00:30"][i]+"Z";
    const actual=screenObservation({timestamp,latitudeDeg,longitudeDeg});
    const [alt,az]=numbers(r[2]),[sun,moon]=numbers(r[3]),sep=numbers(r[4])[0];
    const score=planningScore({target:{altitudeDeg:alt,airmass:airmass(alt),moonSeparationDeg:sep},sun:{altitudeDeg:sun},moon:{altitudeDeg:moon}},.22);
    const row={site,id:r[0],timestamp,reportedSun:sun,currentSun:actual.sun.altitudeDeg,sunDifference:actual.sun.altitudeDeg-sun,reportedMoon:moon,currentMoon:actual.moon.altitudeDeg,moonDifference:actual.moon.altitudeDeg-moon,scoreFromDisplayedGeometry:score.count};
    if(site==="Troparyovo") {
      const [ra,dec]=[[3+37/60,24],[2+20/60,54+38/60],[5/60,-3]][Math.floor(i/2)];
      const hz=Horizon(new Date(timestamp),new Observer(latitudeDeg,longitudeDeg,0),ra,dec,null);
      Object.assign(row,{reportedAltitude:alt,currentAltitude:hz.altitude,altitudeDifference:hz.altitude-alt,reportedAzimuth:az,currentAzimuth:hz.azimuth,azimuthDifference:((hz.azimuth-az+540)%360)-180});
    }
    geometry.push(row);
  });
}
const walk=dir=>readdirSync(resolve(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+"/"+e.name):[dir+"/"+e.name]);
const inputs=[sourcePath,scenePath,"scripts/research/research-accuracy.mjs","scripts/research/research-accuracy-report.mjs","js/vendor/astronomy-engine.js",...walk("js/model").filter(p=>/\.(m?js)$/.test(p))].sort();
const result={schema:"night-atlas-numerical-accuracy/1",generatedAt:new Date().toISOString(),runtime:process.version,sourceHashes:Object.fromEntries(inputs.map(p=>[p,sha(read(p))])),errorConvention:"prediction minus reference; pair change A minus B",field,checks,geometry,allNumericalChecksPassed:checks.every(c=>c.passed)};
mkdirSync(resolve(root,out),{recursive:true});
if(process.argv.includes("--check")) {
  const saved=JSON.parse(read(out+"/results.json"));
  delete saved.generatedAt; delete saved.runtime;
  const comparable={...result};delete comparable.generatedAt;delete comparable.runtime;
  if(JSON.stringify(saved)!==JSON.stringify(comparable)) throw new Error("Research results or source hashes are stale; run npm run research:accuracy");
} else writeFileSync(resolve(root,out,"results.json"),JSON.stringify(result,null,2)+"\n");
renderAccuracyReport(result,root,out,process.argv.includes("--check"));
console.table(checks.map(({name,n,worst,tolerance,passed})=>({name,cases:n,worst,tolerance,passed})));
console.table(field.map(s=>({site:s.site,...s.metrics,changeMae:s.changeMetrics.mae})));
console.table(["Troparyovo","Leninsky"].map(site=>{const rs=geometry.filter(r=>r.site===site);return {site,maxSunDifferenceDeg:Math.max(...rs.map(r=>Math.abs(r.sunDifference))),maxMoonDifferenceDeg:Math.max(...rs.map(r=>Math.abs(r.moonDifference)))};}));
if(!result.allNumericalChecksPassed) process.exitCode=1;
else syncPublicResearch(process.argv.includes("--check"));
