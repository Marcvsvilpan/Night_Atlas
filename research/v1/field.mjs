import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { freeze, score, aggregate, parse, predict, checkPlan } from '../../docs/research/2026-12-18-calibration/averaging/field/pilot.mjs';

const read = f=>readFileSync(f,'utf8');
const json = f=>JSON.parse(read(f));
const hash = s=>createHash('sha256').update(s).digest('hex');
const revision = hash(read(new URL(import.meta.url)));
const save = (f,s)=>writeFileSync(f,s,{flag:'wx'});
const format = o=>JSON.stringify(o,null,2)+'\n';
const base = new URL('../../docs/research/2026-12-18-calibration/averaging/field/',import.meta.url);
const template = read(new URL('readings.csv',base));
const ids = ['A05','B05','A08','B08','A12','B12'];
const mean = a=>a.reduce((x,y)=>x+y,0)/a.length;
const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const keys=['raw_lx','background_lx','gain_fraction','horizontal_m','lamp_height_m','meter_height_m'];

export function validate(plan) {
  checkPlan(plan);
  for(const k of ['dataset_version','orientation_notes','uncertainty_source']) {
    assert(typeof plan[k]==='string' && plan[k].trim(),'Supply '+k);
  }
  for(const [k,lo,hi] of [['fixture_orientation_deg',0,360],['fixture_tilt_deg',-90,91]]) {
    const v=plan[k];
    assert(v===null || (Number.isFinite(v) && v>=lo && v<hi),'Check '+k);
  }
  const u=plan.standard_uncertainties;
  for(const k of keys) assert(u[k]===null || (Number.isFinite(u[k]) && u[k]>=0),'Check '+k);
  return plan;
}

export function rawWeight(rows) {
  assert(rows.length);
  const sum=rows.reduce((total,row)=>{
    const [a,b,c]=[row.utc_before,row.utc_shaded,row.utc_after].map(Date.parse);
    const w=(b-a)/(c-a);
    assert(w>0 && w<1);
    return total+1+w*w+(1-w)**2;
  },0);
  return Math.sqrt(sum)/rows.length;
}

export function propagate(plan,values,weights) {
  const u=plan.standard_uncertainties;
  const missing=keys.filter(k=>u[k]===null);
  if(missing.length) return {status:'Missing standard uncertainties',missing};
  let state=18122026;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/2**32;
  const gaussian=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());
  const gains=[],same=[],averaged=[];
  const samples=Object.fromEntries(ids.map(id=>[id,[]]));
  const draws=16384;
  for(let n=0;n<draws;n++){
    const gain=1+u.gain_fraction*gaussian();
    const background=u.background_lx*gaussian();
    const geometry={lamp_elevation_m:plan.lamp_elevation_m+u.lamp_height_m*gaussian(),stations:{}};
    const lux={};
    for(const id of ids) {
      const station=plan.stations[id];
      geometry.stations[id]={
        actual_radius_m:station.actual_radius_m+u.horizontal_m*gaussian(),
        meter_elevation_m:station.meter_elevation_m+u.meter_height_m*gaussian()
      };
      lux[id]=values[id]*gain+background+u.raw_lx*weights[id]*gaussian();
      samples[id].push(lux[id]);
    }
    if(gain<=0 || lux.A05<=0 || lux.B05<=0 || Object.values(geometry.stations).some(s=>
      s.actual_radius_m<=0 || s.meter_elevation_m>=geometry.lamp_elevation_m)) {
      return {status:'Unresolved. Uncertainty draws cross physical or calibration limits.',drawsAttempted:n+1};
    }
    const p=predict(geometry,lux);
    const mae=k=>mean(ids.slice(2).map(id=>Math.abs(p[id][k]-lux[id])));
    same.push(mae('same'));
    averaged.push(mae('averaged'));
    gains.push(averaged[n]-same[n]);
  }
  const interval=a=>{
    a.sort((a,b)=>a-b);
    const mu=mean(a);
    return {mean:mu,sd:Math.sqrt(mean(a.map(x=>(x-mu)**2))),
      p025:a[Math.floor(draws*.025)],p975:a[Math.floor(draws*.975)]};
  };
  return {status:'Conditional measurement propagation only',draws,seed:18122026,
    directLx:Object.fromEntries(ids.map(id=>[id,interval(samples[id])])),
    sameMAE:interval(same),averagedMAE:interval(averaged),gainLx:interval(gains)};
}

function plot(positions,residual) {
  const rows=Object.entries(positions).filter(([,p])=>p.errors);
  const title=residual?'Residual vs measured illuminance':'Predicted vs measured illuminance';
  const points=rows.flatMap(([id,p])=>['same','averaged'].map(k=>({
    x:p.meanLx,y:residual?p.errors.signed[k]:p.predicted[k],id,k})));
  const vals=points.flatMap(p=>[p.x,p.y]);
  const lo=Math.min(0,...vals),hi=Math.max(.001,...vals),pad=(hi-lo)*.07;
  const x=v=>66+386*(v-lo+pad)/(hi-lo+2*pad);
  const y=v=>436-(x(v)-66);
  const text=(x,y,s)=>'<text x="'+x+'" y="'+y+'">'+s+'</text>';
  const num=v=>Number(v.toPrecision(3));
  let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 525" font-family="sans-serif" font-size="12"><title>'+title+'</title><rect width="490" height="525" fill="white"/>'+text(16,23,title+' (lx)');
  for(let i=0;i<=4;i++) {
    const v=lo+i*(hi-lo)/4;
    out+='<path d="M66 '+y(v)+'H452 M'+x(v)+' 50V436" stroke="#dce1ea"/>'+text(5,y(v)+4,num(v))+text(x(v)-10,460,num(v));
  }
  out+='<path stroke="#555" stroke-dasharray="5 4" d="M'+x(lo)+' '+y(residual?0:lo)+'L'+x(hi)+' '+y(residual?0:hi)+'"/>';
  for(const p of points) {
    const tip='<title>'+p.id+' '+p.k+' '+num(p.y)+' lx</title>';
    out+=p.k==='same'?'<circle cx="'+x(p.x)+'" cy="'+y(p.y)+'" r="4" fill="#12558e">'+tip+'</circle>':
      '<rect x="'+(x(p.x)-5)+'" y="'+(y(p.y)-5)+'" width="10" height="10" fill="none" stroke="#b53f18">'+tip+'</rect>';
  }
  return out+text(166,483,'Measured illuminance (lx)')+text(65,506,'Blue circles = matched     Orange squares = averaged')+'</svg>';
}

function report(plan,csv,record,out) {
  assert.equal(record.inputs.plan.analysis_revision,revision,'Field code changed. Replay with the frozen version.');
  const scored=score(plan,csv,record);
  const result=scored.result;
  const data={...result.calibration,...result.positions}, rows=parse(csv);
  let uncertainty={status:'Incomplete comparison'};
  if(result.overall) {
    const weights={},values={};
    for (const id of ids) {
      values[id]=data[id].meanLx;
      weights[id]=rawWeight(rows.filter(r=>r.position_id===id && !data[id].triplets[Number(r.repeat)-1].excluded));
    }
    uncertainty=propagate(plan,values,weights);
  }
  const summary=result.overall?'Matched MAE '+result.overall.maeLx.same.toFixed(3)+' lx · averaged MAE '+
    result.overall.maeLx.averaged.toFixed(3)+' lx · gain '+result.overall.gainLx.toFixed(3)+' lx':'Incomplete comparison';
  const files={'session.json':format(plan),'readings.csv':csv,'predictions.json':format(record),
    'score.json':format(scored),'uncertainty.json':format(uncertainty),
    'calibration.svg':plot(result.positions,false),'residuals.svg':plot(result.positions,true)};
  files['report.html']='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Night Atlas field record</title>'+
    '<style>body{max-width:980px;margin:4% auto;padding:1rem;font:16px/1.5 system-ui}img{width:min(100%,480px)}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>'+
    '<h1>Two-path field record</h1><p>'+[plan.phase,plan.site_id,plan.lamp_id,plan.session_id,plan.dataset_version].map(esc).join(' · ')+'</p><p>'+summary+'</p>'+
    '<p>Descriptive results for one lamp. Positive gain favors matching. The intervals condition on supplied uncertainties.</p>'+
    '<img src="calibration.svg" alt="Predictions against measured lux"><img src="residuals.svg" alt="Signed residuals against measured lux">'+
    '<h2>Uncertainty</h2><pre>'+esc(format(uncertainty))+'</pre><h2>Measurements and errors</h2><pre>'+esc(format(result))+'</pre>';
  mkdirSync(out);
  for(const [name,value] of Object.entries(files)) save(join(out,name),value);
  save(join(out,'SHA256SUMS'),Object.entries(files).map(([k,v])=>hash(v)+'  '+k+'\n').join(''));
  console.log(summary);
}

async function entry(csv,dest) {
  const rows=parse(csv);
  const prompt=createInterface({input:stdin,output:stdout});
  try {
    const id=await prompt.question('Station ID (A05, B05, A08, B08, A12, B12) ');
    const repeat=await prompt.question('Repeat (1–3) ');
    const row=rows.find(r=>r.position_id===id && r.repeat===repeat);
    assert(row && Object.values(row).slice(2).every(v=>!v),'Choose an empty planned row');
    for (const key of Object.keys(row).slice(2)) row[key]=await prompt.question(key+' ');
    const quote=s=>'"'+s.replaceAll('"','""')+'"';
    save(dest,template.split('\n')[0]+'\n'+rows.map(r=>Object.values(r).map(quote).join(',')).join('\n')+'\n');
  } finally {prompt.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,dir,...args]=process.argv.slice(2);
  if(cmd==='init' && dir && !args.length) {
    mkdirSync(dir);
    save(join(dir,'session.json'),read(new URL('session.json',import.meta.url)));
    save(join(dir,'readings.csv'),template);
  } else if(cmd==='enter' && dir && args.length===1) await entry(read(dir),args[0]);
  else if(cmd==='summary' && dir) {
    const records=[dir,...args].map(json);
    assert(new Set(records.map(r=>r.result.plan.analysis_revision)).size===1,'Mixed analysis revisions');
    console.log(format(aggregate(records)));
  } else if(dir && ((cmd==='freeze' && !args.length) || (cmd==='score' && args.length===1))) {
    const plan={...validate(json(join(dir,'session.json'))),analysis_revision:revision};
    const csv=read(join(dir,'readings.csv')), file=join(dir,'predictions.json');
    if(cmd==='freeze') {
      const record=freeze(plan,csv);
      save(file,format(record));
      save(join(dir,'calibration.csv'),csv);
      console.log(record.inputs.createdAt,record.sha256);
    } else report(plan,csv,json(file),args[0]);
  } else throw Error('Use init DIR | enter INPUT.csv OUTPUT.csv | freeze DIR | score DIR OUT | summary SCORE.json ...');
}
