import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freezePilot,scorePilot } from '../../scripts/cli/ground-pilot.mjs';

const template=readFileSync(new URL('../../docs/field/ground-pilot.csv',import.meta.url),'utf8');
const lamp={wattage:120,efficacyLmW:130,ufr:.14};
const [header,...rows]=template.trim().split(/\r?\n/);
const keys=header.split(',');
const example=rows.map(line=>{
  const fields=line.split(',');
  const r=Object.fromEntries(keys.map((k,i)=>[k,fields[i]]));
  return {...r,site_id:'synthetic',lamp_id:'fixture',session_id:'example',
    actual_radius_m:r.planned_radius_m,azimuth_deg:r.transect==='A'?0:90,
    lamp_elevation_m:8,meter_elevation_m:1,notes:'"test, with ""quotes"""'};
});
const csv=rs=>[header,...rs.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n');
function observe(r,i){
  const utc=offset=>new Date(Date.UTC(2026,0,1,0,i,offset)).toISOString();
  const lx=300*7/(49+Number(r.actual_radius_m)**2)**1.5;
  Object.assign(r,{utc_before:utc(0),utc_shaded:utc(2),utc_after:utc(6),
    open_before_lx:lx+1,shaded_lx:2,open_after_lx:lx+4});
}
example.forEach((r,i)=>{if(r.role==='calibration')observe(r,i);});
const record=freezePilot(csv(example),lamp);
const cosine=freezePilot(csv(example),{...lamp,downExponent:1});
assert.equal(record.inputs.lamp.downExponent,1.7);
assert.equal(cosine.inputs.lamp.downExponent,1);
assert.notEqual(cosine.sha256,record.sha256);
for(const [i,p] of cosine.inputs.predictions.entries()){
  const range2=49+p.geometry.radiusM**2;
  const expected=13416 * 49 / (Math.PI * range2**2);
  assert.ok(Math.abs(p.lux.nominal-expected)<1e-10);
  assert.ok(Math.abs(p.lux.scaledCosine-cosine.inputs.directReference.lux*(74/range2)**2)<1e-10);
  assert.equal(p.lux.uniform,record.inputs.predictions[i].lux.uniform);
}
assert.equal(record.inputs.predictions.length,8);
assert.equal(record.inputs.referenceId,'A05');
assert.throws(()=>scorePilot(csv(example),record),/timestamp/);
example.forEach(observe);
assert.throws(()=>freezePilot(csv(example),lamp),/Freeze/);
const result=scorePilot(csv(example),record);
const current=scorePilot(csv(example),cosine);
assert.equal(current.nominalExponent,1);
assert.deepEqual(current.metrics.uniform,result.metrics.uniform);
assert.notDeepEqual(current.metrics.nominal,result.metrics.nominal);
assert.ok(result.metrics.uniform.maeLx<1e-12);
assert.ok(result.metrics.scaledCosine.maeLx>.1);
assert.equal(result.scoredTestPositions,8);
example[3].exclusion_reason='synthetic dropout';
assert.equal(scorePilot(csv(example),record).excluded.length,1);
example[4].shaded_lx=50;
assert.ok(scorePilot(csv(example),record).positions[0].measuredLx<0);
example[0].open_before_lx+=.1;
assert.throws(()=>scorePilot(csv(example),record),/changed/);
record.inputs.predictions[0].lux.nominal=1;
assert.throws(()=>scorePilot(csv(example),record),/fingerprint/);
