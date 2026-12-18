import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { parseIes, typeCPhotometry } from '../../../js/research/photometry.js';

const dir = process.argv[2];
const sample = JSON.parse(readFileSync(new URL('sample.json', import.meta.url)));
const original = JSON.parse(readFileSync(new URL('../2026-12-15-directional-calibration/profile.json', import.meta.url)));
const ids = [...new Set(sample.map(row => row[1]))].sort();
const profiles = [], excluded = [];
for (const id of ids) {
  const families = sample.filter(row => row[1] === id).map(row => row[0]);
  const path = join(dir, id+'.ies');
  if (!existsSync(path)) {
    excluded.push({id,families,reason:existsSync(join(dir,id+'.zip'))?'no unique IES':'download unavailable'});
    continue;
  }
  const bytes = readFileSync(path), text = bytes.toString('latin1');
  const field = key => text.match(new RegExp('^\\['+key+'\\][ \\t]*(.*)$','mi'))?.[1].trim();
  let table;
  try { table = parseIes(text).photometry.typeC; }
  catch(e) { excluded.push({id,families,reason:e.message}); continue; }
  const source = typeCPhotometry(table);
  const at = (r,h,degrees) => {
    const d = Math.hypot(r,h);
    return source.intensity(-h/d,degrees*Math.PI/180)*source.integral*h/d**3;
  };
  if(id === original.product) {
    assert.equal(field('TEST'), original.test);
    original.lux.forEach((row,i)=>row.forEach((v,j)=>
      assert.ok(Math.abs(v-at(original.radiiM[j],7,2.5*i))<1e-8)));
  }
  const ring = (r,h,offset=0) => Array.from({length:72},(_,i)=>+at(r,h,5*i+offset).toFixed(8));
  const grid = (h,offset=0) => [5,8,12].map(r=>ring(r,h,offset));
  const name = field('LUMINAIRE') ?? field('LUMCAT');
  const maxStep = axis => Math.max(...axis.slice(1).map((v,i)=>v-axis[i]));
  profiles.push({id,families,name,test:field('TEST'),code:name.match(/\bD[A-Z](?:\d\d)?\b/)?.[0] ?? 'other',
    sha256:createHash('sha256').update(bytes).digest('hex'),
    nativeVertical:table.verticalDeg,azimuthStepMax:maxStep(table.azimuthDeg),
    references:Object.fromEntries([3,5,7,9,10,11,13,15].map(r=>[r,ring(r,7)])),
    r9:{inner:ring(8.75,7),outer:ring(9.25,7),low:ring(9,5),high:ring(9,9),shift:ring(9,7,2.5)},
    h7:grid(7),h5:grid(5),h9:grid(9),shift:grid(7,2.5),inner:ring(4.75,7),outer:ring(5.25,7)});
}
console.log(JSON.stringify({profiles,excluded},null,0));
