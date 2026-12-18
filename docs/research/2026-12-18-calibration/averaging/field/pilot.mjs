import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = file => readFileSync(file,'utf8');
const digest = text => createHash('sha256').update(text).digest('hex');
const fingerprint = obj => digest(JSON.stringify(obj));
const code = digest(read(new URL(import.meta.url)));
const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
const header = ['position_id','repeat','utc_before','utc_shaded','utc_after',
  'open_before_lx','shaded_lx','open_after_lx','raw_file','exclusion_reason','notes'];
const refs=['A05','B05'], targets=['A08','B08','A12','B12'];
const stations=[...refs,...targets];
const methods=['same','cross','averaged'];
const mapKeys=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]));
const positive=x=>Number.isFinite(x) && x>0;

export function parse(text) {
  const records=[];
  let row=[], quoted=false, closed=false, value='';
  const csv=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
  for(let i=0;i<csv.length;i++){
    const c=csv[i];
    if(quoted){
      if(c!=='"') value+=c;
      else if(csv[i+1]==='"'){value+='"';i++;}
      else {quoted=false;closed=true;}
    } else if(c===','||c==='\n'){
      row.push(value.trim()); value=''; closed=false;
      if(c==='\n'){
        if(row.some(Boolean))records.push(row);
        row=[];
      }
    } else {
      assert(!closed,'Extra text after quoted field');
      if(c==='"'){assert(!value,'Unexpected CSV quote');quoted=true;}
      else value+=c;
    }
  }
  assert(!quoted,'Unclosed quote');
  assert.deepEqual(records.shift(),header,'Keep the readings.csv header');
  const rows=records.map(fields=>{
    assert.equal(fields.length,header.length,'Check CSV columns');
    return Object.fromEntries(header.map((k,i)=>[k,fields[i]]));
  });
  const expected=stations.flatMap(id=>[1,2,3].map(n=>id+'-'+n));
  assert.deepEqual(rows.map(r=>r.position_id+'-'+r.repeat).sort(),expected.sort(),
    'Keep exactly three repeats at each of the six stations');
  return rows.sort((a,b)=>stations.indexOf(a.position_id)-stations.indexOf(b.position_id)||a.repeat-b.repeat);
}

export function checkPlan(plan) {
  for (const key of ['site_id','lamp_id','session_id','meter_model','meter_serial',
    'meter_specification','calibration_record','screen_and_drift_checks','conditions']) {
    assert(typeof plan[key]==='string' && plan[key].trim(),'Supply '+key);
  }
  assert(['practice','pilot','evaluation'].includes(plan.phase),'Check phase');
  assert([1,2,3].includes(plan.min_valid_repeats),'Set min_valid_repeats from 1 to 3');
  assert(Number.isFinite(plan.max_open_drift_lx) && plan.max_open_drift_lx>=0,'Set max_open_drift_lx');
  const {A,B}=plan.azimuth_deg, tol=plan.perpendicular_tolerance_deg;
  assert([A,B].every(v=>Number.isFinite(v)&&v>=0&&v<360),'Enter bearings in [0,360)');
  const separation=Math.min(Math.abs(A-B),360-Math.abs(A-B));
  assert(Number.isFinite(tol)&&tol>=0&&tol<90&&Math.abs(separation-90)<=tol,
    'Check perpendicular_tolerance_deg and path separation');
  assert(Number.isFinite(plan.lamp_elevation_m),'Enter lamp_elevation_m');
  assert.deepEqual(Object.keys(plan.stations).sort(),stations.slice().sort(),'Use the six planned positions');
  for (const path of ['A','B']) {
    let last=0;
    for (const suffix of ['05','08','12']) {
      const id=path+suffix, g=plan.stations[id];
      assert(positive(g.actual_radius_m) && g.actual_radius_m>last &&
        Number.isFinite(g.meter_elevation_m) && plan.lamp_elevation_m>g.meter_elevation_m,
        'Check increasing radii and elevations at '+id);
      last=g.actual_radius_m;
    }
  }
}

export function predict(plan,calibration) {
  const factor=id=>{
    const station=plan.stations[id], gap=plan.lamp_elevation_m-station.meter_elevation_m;
    return gap/Math.hypot(station.actual_radius_m,gap)**3;
  };
  return mapKeys(targets,id=>{
    const a=calibration.A05/factor('A05')*factor(id);
    const b=calibration.B05/factor('B05')*factor(id);
    const averaged=(a+b)/2;
    assert([a,b,averaged].every(positive),'Check calibration and geometry');
    return id.startsWith('A') ? {same:a,cross:b,averaged} : {same:b,cross:a,averaged};
  });
}

function utc(v) {
  const t=Date.parse(v);
  assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v) && Number.isFinite(t) &&
    new Date(t).toISOString().slice(0,19)===v.slice(0,19),'Check UTC timestamp '+v);
  return t;
}
export function direct(before,shade,after,fraction) {
  assert(fraction>0 && fraction<1,'Shaded time must be between open readings');
  return (1-fraction)*before+fraction*after-shade;
}

function measure(rows,ids,plan,freezeTime) {
  const intervals=[];
  const data=mapKeys(ids,id=>{
    const triplets=rows.filter(r=>r.position_id===id).map(r=>{
      const repeat=Number(r.repeat);
      if (r.exclusion_reason) return {repeat,excluded:r.exclusion_reason};
      assert(r.raw_file,'Provide a raw file reference for '+id);
      const [start,middle,end]=[r.utc_before,r.utc_shaded,r.utc_after].map(utc);
      assert(start<middle && middle<end,'Check timestamp order at '+id);
      assert(refs.includes(id) ? end<=freezeTime : start>freezeTime,
        'Calibration must precede the freeze and targets must follow it at '+id);
      intervals.push([start,end]);
      const [a,b,c]=[r.open_before_lx,r.shaded_lx,r.open_after_lx].map(v=>{
        assert(/^(?:\d+\.?\d*|\.\d+)$/.test(v)&&Number.isFinite(+v),'Check lux at '+id);
        return +v;
      });
      const directLx=direct(a,b,c,(middle-start)/(end-start)), driftLx=c-a;
      const excluded=Math.abs(driftLx)>plan.max_open_drift_lx?'Open drift exceeds limit':null;
      return {repeat,directLx,driftLx,excluded};
    });
    const valid=triplets.filter(v=>!v.excluded);
    const meanLx=valid.length>=plan.min_valid_repeats ? mean(valid.map(t=>t.directLx)) : null;
    return {triplets,valid:valid.length,meanLx};
  });
  intervals.sort((a,b)=>a[0]-b[0]);
  intervals.forEach(([start],i)=>assert(!i||start>intervals[i-1][1],'Overlapping measurement sequences'));
  return data;
}

function prepare(plan,rows,createdAt) {
  checkPlan(plan);
  const referenceRows=rows.filter(r=>refs.includes(r.position_id));
  const calibration=measure(referenceRows,refs,plan,utc(createdAt));
  const lux=mapKeys(refs,id=>calibration[id].meanLx);
  assert(Object.values(lux).every(positive),'Both 5 m references need enough valid repeats and a positive mean');
  return {format:'night-atlas-two-path/1',createdAt,code,plan,referenceRows,calibration,
    predictionsLx:predict(plan,lux)};
}
export function freeze(plan,csv) {
  const rows=parse(csv);
  assert(rows.filter(r=>targets.includes(r.position_id)).every(r=>header.slice(2).every(k=>!r[k])),
    'Freeze before filling any target fields');
  const inputs=prepare(plan,rows,new Date().toISOString());
  return {inputs,sha256:fingerprint(inputs)};
}

export function errors(predicted,measured) {
  const signed=mapKeys(methods,k=>predicted[k]-measured);
  const absolute=mapKeys(methods,k=>Math.abs(signed[k]));
  absolute.random=(absolute.same+absolute.cross)/2;
  return {signed,absolute,gainLx:absolute.averaged-absolute.same};
}

const metrics=[...methods,'random'];
function summarize(values) {
  const maeLx=mapKeys(metrics,k=>mean(values.map(v=>v[k])));
  return {maeLx,gainLx:maeLx.averaged-maeLx.same};
}
export function score(plan,csv,record) {
  const {inputs,sha256}=record;
  assert.equal(fingerprint(inputs),sha256,'Prediction file fingerprint mismatch');
  const rows=parse(csv);
  assert.equal(fingerprint(prepare(plan,rows,inputs.createdAt)),sha256,
    'Plan, reference rows or code changed since freeze');
  const measured=measure(rows,targets,plan,utc(inputs.createdAt));
  const positions=mapKeys(targets,id=>{
    const target=measured[id], predicted=inputs.predictionsLx[id];
    return {...target,predicted,errors:target.meanLx===null ? null : errors(predicted,target.meanLx)};
  });
  const report=ids=>ids.every(id=>positions[id].errors)
    ? summarize(ids.map(id=>positions[id].errors.absolute)) : null;
  const result={format:'night-atlas-two-path-score/1',predictionHash:sha256,sheetHash:digest(csv),
    frozenAt:inputs.createdAt,calibration:inputs.calibration,
    plan,positions,byRadius:{8:report(targets.slice(0,2)),12:report(targets.slice(2))},
    overall:report(targets)};
  return {result,sha256:fingerprint(result)};
}

export function aggregate(records) {
  assert(records.length,'Provide at least one scored session');
  const seen=new Set(), sheets=new Set(), sites=new Map(), incomplete=[];
  const phase=records[0].result.plan.phase;
  for (const {result,sha256} of records) {
    assert(result.format==='night-atlas-two-path-score/1' && fingerprint(result)===sha256,'Invalid score file');
    const {site_id:site,lamp_id:lamp,session_id:session}=result.plan;
    assert.equal(result.plan.phase,phase,'Keep study phases separate');
    const id=JSON.stringify([site,lamp,session]);
    assert(!seen.has(id),'Duplicate session');
    seen.add(id);
    assert(!sheets.has(result.sheetHash),'Duplicate reading sheet');
    sheets.add(result.sheetHash);
    if (!result.overall) { incomplete.push({site,lamp,session}); continue; }
    if (!sites.has(site)) sites.set(site,new Map());
    const lamps=sites.get(site);
    if (!lamps.has(lamp)) lamps.set(lamp,[]);
    lamps.get(lamp).push(result.overall.maeLx);
  }
  const bySite=Array.from(sites,([site,lamps])=>{
    const byLamp=Array.from(lamps,([lamp,list])=>({lamp,sessions:list.length,...summarize(list)}));
    return {site,byLamp,...summarize(byLamp.map(l=>l.maeLx))};
  });
  return {phase,sessions:seen.size,incomplete,bySite,
    equalSiteMean:bySite.length?summarize(bySite.map(s=>s.maeLx)):null};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,...args]=process.argv.slice(2);
  const json=path=>JSON.parse(read(path));
  let output;
  if (cmd==='summary') output=aggregate(args.map(json));
  else {
    assert(['freeze','score'].includes(cmd)&&args.length===3,
      'Use freeze|score session.json readings.csv predictions.json or summary score1.json ...');
    const [plan,csv,file]=args;
    if (cmd==='freeze') {
      output=freeze(json(plan),read(csv));
      writeFileSync(file,JSON.stringify(output,null,2)+'\n',{flag:'wx'});
    } else output=score(json(plan),read(csv),json(file));
  }
  console.log(JSON.stringify(output,null,2));
}
