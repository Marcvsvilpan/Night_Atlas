import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read = name => readFileSync(new URL(name,import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const mean = xs => xs.reduce((s,x)=>s+x,0)/xs.length;
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, a+' differs from '+b);
const distance = (r,h=7) => Math.hypot(h,r);
const scale = (r,h=7,n=0) => (distance(5,h)/distance(r,h))**(3+n);
const radii = [5,8,12];
const args = process.argv.slice(2);

const records = JSON.parse(read('observations.json'));
if (args.includes('--check-source')) {
  const name='docs/field/observations/2026-11-troparyovo-leninsky/record.md';
  const original=read('../../../'+name);
  assert.equal(sha(original),records.sha256);
  for(const row of records.sessions){
    const section=original.toString().split('## '+row.site+' · Table 3b')[1].split('##')[0];
    const values=section.split('\n').filter(line=>/^\| E0\d /.test(line)).map(line=>Number(line.split('|')[4]));
    assert.deepEqual(values,row.pairsLx.flat());
  }
}
const field = records.sessions.map(row=>{
  const [a,b]=[0,1].map(k=>mean(row.pairsLx.map(pair=>pair[k])));
  return {site:row.site,endpoint:row.endpoint,nearLx:a,farLx:b,dropLx:a-b,ratio:b/a,
    roundingOnlyRatioEnvelope:[(b-0.1)/a,b/(a-0.1)]};
});
const trp=field.find(s=>s.endpoint==='direct');
const nominal=r=>13416*2.7*(7/distance(r))**2.7/(2*Math.PI*distance(r)**2);
const transfer={default5:nominal(5),default20:nominal(20),uniform20:trp.nearLx*scale(20),
  cosine20:trp.nearLx*scale(20,7,1.7),uniformRatio:scale(20),cosineRatio:scale(20,7,1.7)};
const extract = args.indexOf('--ies');
let profile;
if (extract>=0) {
  const bytes=readFileSync(args[extract+1]);
  const src=bytes.toString().replaceAll('\r','');
  assert.match(src,/\[TEST\]\s+LVE1603230\n/);
  assert.match(src,/\[LUMINAIRE\] BGP761 LED84-4S\/740 I DM10 DGR 62 S\n/);
  const data=src.split('TILT=NONE\n')[1].trim().split(/\s+/).map(Number);
  const [,,mult,nv,nh,type]=data;
  assert.deepEqual([mult,nv,nh,type],[1,73,145,1]);
  assert.equal(data.length,13+nv+nh+nv*nh);
  const vertical=data.slice(13,13+nv), start=13+nv+nh;
  for(let i=0;i<nh;i++)near(data[13+nv+i],2.5*i);
  for(let i=0;i<nv;i++)near(data[start+i],data[start+i+144*nv]);
  const rows=Array.from({length:144},(_,j)=>radii.map(r=>{
    const theta=Math.atan(r/7)*180/Math.PI;
    const i=vertical.findIndex(angle=>angle>=theta);
    assert(i>0);
    const w=(theta-vertical[i-1])/(vertical[i]-vertical[i-1]);
    const k=start+j*nv+i;
    return ((1-w)*data[k-1]+w*data[k])*7/distance(r)**3;
  }));
  profile={product:'910925866496',test:'LVE1603230',sourceSha256:sha(bytes),
    stepDeg:2.5,heightGapM:7,radiiM:radii,lux:rows};
  if(args.includes('--extract')){console.log(JSON.stringify(profile,null,2));process.exit(0);}
  const saved=JSON.parse(read('profile.json'));
  if(profile.sourceSha256!==saved.sourceSha256)console.error('File bytes differ. Checking the derived values.');
  rows.forEach((row,i)=>row.forEach((v,k)=>near(v,saved.lux[i][k])));
} else profile=JSON.parse(read('profile.json'));
assert.deepEqual(profile.radiiM,radii);assert.equal(profile.lux.length,144);
assert.equal(profile.heightGapM,7);assert.equal(profile.stepDeg,2.5);
const score=(truth,pred)=>{
  const [x,y]=truth,[a,b]=pred;
  const same=(Math.abs(x-a)+Math.abs(y-b))/2;
  const cross=(Math.abs(x-b)+Math.abs(y-a))/2;
  const overlap=Math.max(0,Math.min(Math.max(x,y),Math.max(a,b))-Math.max(Math.min(x,y),Math.min(a,b)));
  const gain=cross-same;
  near(gain,Math.sign((x-y)*(a-b))*overlap);
  const floor=Math.abs(x-y)/2;
  for(const c of [a,b,(x+y)/2])assert.ok((Math.abs(x-c)+Math.abs(y-c))/2+1e-10>=floor);
  return {truth,pred,same,cross,gain,overlap,floor};
};
near(score([2,2],[1,4]).gain,0);near(score([1,5],[5,1]).gain,-4);
near(score([1,5],[1,5]).gain,4);near(score([1,2],[3,4]).gain,0);
const sweep=(n=0)=>profile.lux.map((x,i)=>{
  const y=profile.lux[(i+36)%144],ref=[x[0],y[0]];
  const tests=[8,12].map((r,j)=>score([x[j+1],y[j+1]],ref.map(v=>v*scale(r,7,n))));
  return {angle:i*2.5,ref,tests,...Object.fromEntries(['same','cross','gain','floor'].map(k=>[k,mean(tests.map(t=>t[k]))]))};
});
function summary(rows){
  const gs=rows.map(row=>row.gain),eps=1e-10;
  return {same:mean(rows.map(row=>row.same)),cross:mean(rows.map(row=>row.cross)),gain:mean(gs),
    randomReference:mean(rows.map(row=>(row.same+row.cross)/2)),improvementOverRandom:mean(gs)/2,
    lower:Math.min(...gs),upper:Math.max(...gs),positive:gs.filter(v=>v>eps).length,
    tied:gs.filter(v=>Math.abs(v)<=eps).length,negative:gs.filter(v=>v< -eps).length};
}
function report(n){
  const rows=sweep(n);
  return {exponent:n,example:rows[0],byRadius:[0,1].map(j=>summary(rows.map(row=>row.tests[j]))),joint:summary(rows),
    reversals:[1,2].map(k=>rows.filter(row=>(row.ref[0]-row.ref[1])*(row.tests[k-1].truth[0]-row.tests[k-1].truth[1])<0).length),
    allGains:rows.map(r=>r.gain)};
}
console.log(JSON.stringify({field,transfer,uniform:report(0),cosine:report(1.7)},null,2));

