import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { directHorizontalLuxAt, resolvePhotometry, SYNTHETIC_DOWN_EXPONENT } from '../../js/model/ground-photometry.js';
import { COSINE_BEAM } from '../../js/model/planner-physics.js';

const read = file => readFileSync(file,'utf8');
const digest = text => createHash('sha256').update(text).digest('hex');
const modelHash = digest(['ground-photometry.js', 'planner-physics.js']
  .map(name => read(new URL('../../js/model/' + name, import.meta.url))).join('\n'));
const scriptHash = digest(read(new URL(import.meta.url)));
const header = read(new URL('../../docs/field/ground-pilot.csv',import.meta.url)).split(/\r?\n/)[0].split(',');
const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
const names = ['nominal','scaledCosine','uniform'];
const byModel = fn => Object.fromEntries(names.map(k=>[k,fn(k)]));
const times = ['utc_before','utc_shaded','utc_after'];
const light = ['open_before_lx','shaded_lx','open_after_lx'];
function requireValue(ok,message) {
  if(!ok) throw new Error(message);
}

function parseCsv(csv){
  const records=[];
  let row=[], quoted=false, closed=false, value='';
  const text=csv.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c!=='"') value+=c;
      else if(text[i+1]==='"'){value+='"';i++;}
      else {quoted=false;closed=true;}
    } else if(c===','||c==='\n'){
      row.push(value.trim()); value=''; closed=false;
      if(c==='\n'){
        if(row.some(Boolean))records.push(row);
        row=[];
      }
    } else {
      requireValue(!closed,'Extra text after a quoted CSV field');
      if(c==='"'){requireValue(!value,'Unexpected CSV quote');quoted=true;}
      else value+=c;
    }
  }
  requireValue(!quoted && records.shift()?.join(',')===header.join(','),'Use the supplied ground-pilot.csv header and comma delimiters');
  return records.map((fields,i)=>{
    requireValue(fields.length===header.length,'Check columns in record '+(i+2));
    return Object.fromEntries(header.map((k,j)=>[k,fields[j]]));
  });
}

function number(row,key){
  const v=row[key];
  requireValue(v!=='' && Number.isFinite(+v),row.position_id+' needs '+key);
  return +v;
}
function triplet(row){
  const t=times.map(k=>{
    const v=row[k];
    requireValue(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)&&Number.isFinite(Date.parse(v)),
      row.position_id+' needs a UTC timestamp in '+k);
    return Date.parse(v);
  });
  requireValue(t[0]<t[1] && t[1]<t[2],row.position_id+' needs ordered times');
  const [a,b,c]=light.map(k=>number(row,k));
  const w=(t[1]-t[0])/(t[2]-t[0]);
  return {repeat:row.repeat,directLx:(1-w)*a+w*c-b,openDriftLx:c-a};
}
function prepare(csv,lamp,freeze){
  const rows=parseCsv(csv);
  requireValue(rows.length,'No readings');
  const identity=['site_id','lamp_id','session_id','phase'];
  for(const k of identity)requireValue(rows[0][k] && rows.every(r=>r[k]===rows[0][k]),'Supply one '+k+' per sheet');
  requireValue(rows[0].phase==='pilot','This tool scores pilot sheets only');
  const groups=new Map(), seen=new Set(), excluded=[];
  const inventory=rows.map(r=>{
    const id=r.position_id;
    requireValue(id && r.repeat && ['test','calibration'].includes(r.role),'Check position, role and repeat');
    const key=JSON.stringify([id,r.repeat]);
    requireValue(!seen.has(key),'Duplicate repeat at '+id);
    seen.add(key);
    if(freeze&&r.role==='test')requireValue([...times,...light].every(k=>r[k]===''),'Freeze before entering test observations');
    const geometry={radiusM:number(r,'actual_radius_m'),lampHeightM:number(r,'lamp_elevation_m'),
      receiverHeightM:number(r,'meter_elevation_m'),azimuth:number(r,'azimuth_deg')};
    requireValue(geometry.radiusM>=0 && geometry.lampHeightM>geometry.receiverHeightM &&
      geometry.azimuth>=0 && geometry.azimuth<360,'Check geometry at '+id);
    if(!groups.has(id))groups.set(id,{id,role:r.role,geometry,values:[]});
    const group=groups.get(id);
    requireValue(group.role===r.role && JSON.stringify(group.geometry)===JSON.stringify(geometry),'Inconsistent geometry or role at '+id);
    if(r.exclusion_reason)excluded.push({id,repeat:r.repeat,reason:r.exclusion_reason});
    else if(!freeze||r.role==='calibration')group.values.push(triplet(r));
    return Object.fromEntries(header.filter(k=>r.role==='calibration'||![...times,...light,'exclusion_reason','raw_file','prediction_file','notes'].includes(k)).map(k=>[k,r[k]]));
  });
  const all=[...groups.values()], refs=all.filter(g=>g.role==='calibration'), tests=all.filter(g=>g.role==='test');
  requireValue(refs.length===1 && refs[0].values.length && tests.length,'Need one usable calibration position and separate test positions');
  const ref=refs[0], lux=mean(ref.values.map(v=>v.directLx));
  const {radiusM,lampHeightM,receiverHeightM}=ref.geometry;
  const directReference={radiusM,separationM:lampHeightM-receiverHeightM,lux};
  requireValue([lamp.wattage,lamp.efficacyLmW,lamp.ufr].every(Number.isFinite) && lamp.wattage>0 &&
    lamp.efficacyLmW>0 && lamp.efficacyLmW<=683 && lamp.ufr>=0 && lamp.ufr<1,'Check watts, efficacy and upward fraction');
  const uniform=resolvePhotometry({...lamp,directReference});
  const predict=(f,g)=>directHorizontalLuxAt({...g.geometry,
    downwardLm:f.wattage*f.efficacyLmW*(1-f.ufr),exponent:f.downExponent});
  const factor=lux/predict(lamp,ref);
  const predictions=tests.map(g=>{
    requireValue(JSON.stringify(g.geometry)!==JSON.stringify(ref.geometry),'Test position repeats the reference geometry');
    const nominal=predict(lamp,g);
    const lux={nominal,scaledCosine:factor*nominal,uniform:predict(uniform,g)};
    requireValue(Object.values(lux).every(Number.isFinite),'Non-finite prediction');
    return {id:g.id,geometry:g.geometry,lux};
  });
  const inputs={modelHash,scriptHash,inventory,lamp,directReference,referenceId:ref.id,predictions};
  return {inputs,tests,excluded};
}

export function freezePilot(csv,lamp){
  // Record the choice before the held-out readings are entered. Scoring
  // uses that saved exponent even if the map's defaults change later.
  const downExponent=lamp.downExponent ?? SYNTHETIC_DOWN_EXPONENT;
  const {inputs}=prepare(csv,{...lamp,downExponent},true);
  return {format:'night-atlas-ground-pilot/1',createdAt:new Date().toISOString(),inputs,
    sha256:digest(JSON.stringify(inputs))};
}
export function scorePilot(csv,record){
  requireValue(record.format==='night-atlas-ground-pilot/1' && digest(JSON.stringify(record.inputs))===record.sha256,
    'Invalid prediction file or fingerprint');
  const {inputs,tests,excluded}=prepare(csv,record.inputs.lamp,false);
  requireValue(digest(JSON.stringify(inputs))===record.sha256,'Calibration, geometry, inventory or code changed since prediction');
  const positions=tests.flatMap((g,i)=>{
    if(!g.values.length)return [];
    const measuredLx=mean(g.values.map(v=>v.directLx));
    const prediction=record.inputs.predictions[i];
    return [{...prediction,triplets:g.values,measuredLx,errorLx:byModel(k=>prediction.lux[k]-measuredLx)}];
  });
  requireValue(positions.length,'No eligible test positions');
  const metrics=byModel(k=>{
    const errors=positions.map(p=>p.errorLx[k]);
    return {maeLx:mean(errors.map(Math.abs)),biasLx:mean(errors),rmseLx:Math.sqrt(mean(errors.map(e=>e*e)))};
  });
  return {scope:'One pilot session. No independent field accuracy claim.',predictionHash:record.sha256,
    nominalExponent:inputs.lamp.downExponent,
    sheetHash:digest(csv),plannedTestPositions:tests.length,scoredTestPositions:positions.length,
    excluded,metrics,positions};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [command,sheet,file,...args]=process.argv.slice(2);
  const planner=args.length===4 && args[3]==='--planner';
  if(command==='predict' && (args.length===3 || planner)){
    const [wattage,efficacyLmW,ufr]=args.slice(0,3).map(Number);
    const downExponent=planner ? COSINE_BEAM : SYNTHETIC_DOWN_EXPONENT;
    const record=freezePilot(read(sheet),{wattage,efficacyLmW,ufr,downExponent});
    writeFileSync(file,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
    console.log('Saved predictions for '+record.inputs.predictions.length+' positions with beam exponent '+downExponent+'.');
  } else if(command==='score' && file && !args.length){
    console.log(JSON.stringify(scorePilot(read(sheet),JSON.parse(read(file))),null,2));
  } else throw new Error('Use predict sheet.csv predictions.json watts efficacy upwardFraction [--planner] or score sheet.csv predictions.json');
}
