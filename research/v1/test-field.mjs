import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { rawWeight, propagate, validate } from './field.mjs';
import { parse } from '../../docs/research/2026-12-18-calibration/averaging/field/pilot.mjs';
const file=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const plan=JSON.parse(file('session.json'));
assert.throws(()=>validate(plan),/site_id/);
const field='../../docs/research/2026-12-18-calibration/averaging/field/';
const rows=parse(file(field+'readings.csv'));
assert.equal(rows.length,18);
assert(rows.every(r=>Object.values(r).slice(2).every(v=>v==='')));
assert.equal(propagate(plan,{},{}).missing.length,6);
assert.equal(rawWeight([{utc_before:'2000-01-01T00:00:00Z',utc_shaded:'2000-01-01T00:00:01Z',
  utc_after:'2000-01-01T00:00:02Z'}]),Math.sqrt(1.5));
const profile=JSON.parse(file('../../docs/research/2026-12-15-directional-calibration/profile.json'));
const values={},weights={};
plan.lamp_elevation_m=profile.heightGapM;
for (const [k,v] of Object.entries(plan.stations)){
  v.actual_radius_m=Number(k.slice(1)); v.meter_elevation_m=0;
  values[k]=profile.lux[k.startsWith('A')?0:36][profile.radiiM.indexOf(v.actual_radius_m)];
  weights[k]=1;
}
for(const k in plan.standard_uncertainties)plan.standard_uncertainties[k]=0;
const result=propagate(plan,values,weights);
assert.equal(result.gainLx.p025,result.gainLx.p975);
assert(result.sameMAE.mean>0);
console.log('Verified field input guards, raw-reading weights and zero-variance propagation.');
