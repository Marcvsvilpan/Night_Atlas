import {check,solve,sum} from './transport.js';
import {summary,randomStream} from './statistics.js';

const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const transpose=a=>a[0].map((_,i)=>a.map(row=>row[i]));
function gram(a) {
  const columns=transpose(a);
  return columns.map(x=>columns.map(y=>dot(x,y)));
}

function whiten(rows,cov) {
  check(cov.length===rows.length && cov.every((r,i)=>r.length===rows.length &&
    r.every((v,j)=>Number.isFinite(v)&&v===cov[j][i])),'Expected symmetric covariance');
  const L=cov.map(r=>r.map(()=>0)),out=[];
  for(let i=0;i<rows.length;i++){
    for(let j=0;j<=i;j++){
      const v=cov[i][j]-dot(L[i],L[j]);
      if(i===j) check(v>0,'Covariance must be positive definite');
      L[i][j]=i===j?Math.sqrt(v):v/L[j][j];
    }
    out.push(rows[i].map((x,k)=>(x-sum(out.map((r,j)=>r[k]*L[i][j])))/L[i][i]));
  }
  return out;
}

function singularValues(rows){
  const A=gram(rows), n=A.length;
  for(let sweep=0;sweep<60;sweep++){
    let changes=0;
    for(let i=0;i<n;i++) for(let j=i+1;j<n;j++){
      if(Math.abs(A[i][j])<=1e-14*Math.sqrt(Math.abs(A[i][i]*A[j][j]))) continue;
      const t=.5*Math.atan2(2*A[i][j],A[j][j]-A[i][i]),c=Math.cos(t),s=Math.sin(t);
      for(let k=0;k<n;k++) [A[k][i],A[k][j]]=[c*A[k][i]-s*A[k][j],s*A[k][i]+c*A[k][j]];
      for(let k=0;k<n;k++) [A[i][k],A[j][k]]=[c*A[i][k]-s*A[j][k],s*A[i][k]+c*A[j][k]];
      changes++;
    }
    if(!changes) break;
  }
  return A.map((r,i)=>Math.sqrt(Math.max(0,r[i]))).sort((a,b)=>b-a);
}

export function fitScales(X,y,cov,prior) {
  const n=X[0].length;
  check(n>0&&n<=64&&X.length===y.length&&X.every(r=>r.length===n&&r.every(Number.isFinite))&&y.every(Number.isFinite),'Invalid calibration data');
  const rows=whiten(X.map((r,i)=>[...r,y[i]]),cov);
  const singular=singularValues(rows.map(r=>r.slice(0,n)));
  const rank=singular.filter(v=>v>singular[0]*1e-7).length;
  if(prior){
    check(prior.mean.length===n&&prior.mean.every(Number.isFinite),'Invalid prior');
    rows.push(...whiten(prior.mean.map((m,i)=>[...prior.mean.map((_,j)=>+(i===j)),m]),prior.covariance));
  } else check(rank===n,'Lamp scales are not identifiable. Add independent measurements or a documented prior.');
  const H=gram(rows),x=Array(n).fill(1);
  for(let pass=0;pass<10000;pass++){
    let change=0;
    for(let i=0;i<n;i++){
      const next=Math.max(0,x[i]+(H[i][n]-dot(x,H[i]))/H[i][i]);
      change=Math.max(change,Math.abs(next-x[i]));
      x[i]=next;
    }
    if(change<1e-10) return {scales:x,singular,rank,priorDependent:rank<n};
  }
  throw new Error('Calibration did not converge. Check conditioning.');
}

function metrics(rows){
  const avg=fn=>sum(rows.map(fn))/rows.length;
  const intervals=rows.filter(r=>r.interval);
  return {n:rows.length,bias:avg(r=>r.error),mae:avg(r=>Math.abs(r.error)),rmse:Math.sqrt(avg(r=>r.error**2)),
    intervals:intervals.length,coverage:intervals.length?sum(intervals.map(r=>+(r.measured>=r.interval[0]&&r.measured<=r.interval[1])))/intervals.length:null,
    meanWidth:intervals.length?sum(intervals.map(r=>r.interval[1]-r.interval[0]))/intervals.length:null};
}

export function fieldStudy(study) {
  const {scene,observations,measurement,seed}=study;
  check(measurement && ['lx','W m^-2 sr^-1'].includes(measurement.units) && measurement.instrument &&
    measurement.calibration && measurement.response && measurement.utc && measurement.datum,'Specify instrument, calibration, response, UTC, units and datum');
  const sky=measurement.units!=='lx';
  check(measurement.datum===scene.geometry.frame.verticalDatum && measurement.utc===study.utc,
    'Study time or datum mismatch');
  check(sky||measurement.response==='CIE photopic, horizontal','Use horizontal photopic lux');
  check(!sky||measurement.band===scene.band,'Sky passband mismatch');
  // A single-lamp solve already predicts all receivers and directions.
  // Reuse it for repeated states within this study only.
  const predictions=scene.lamps.map(()=>new Map());
  const seen=new Set(), excluded=[],rows=[];
  for(const [index,r] of observations.entries()){
    if(r.exclude){ excluded.push({index,reason:r.exclude});continue; }
    check(r.session && !seen.has(r.session) && ['calibration','evaluation'].includes(r.role) &&
      Number.isFinite(r.measured) && Number.isFinite(r.sigma)&&r.sigma>0,'Expected one independent summary per session with positive uncertainty');
    seen.add(r.session);
    check(r.units===measurement.units && r.response===measurement.response && r.utc===measurement.utc &&
      r.datum===measurement.datum && r.instrument===measurement.instrument && r.calibration===measurement.calibration &&
      (!sky||r.band===scene.band),'Measurement metadata mismatch');
    check(['local','total','contrast'].includes(r.quantity),'Specify local, total or contrast measurement');
    const background=r.quantity==='total'?r.background:0;
    check(Number.isFinite(background)&& (r.quantity!=='total'||r.backgroundSource),'Total measurements need an independent background');
    const predict=(i,dims)=>{
      const dim=scene.lamps[i].dim*(dims?dims[i]:1);
      const cache=predictions[i];
      if(!cache.has(dim)){
        const lamps=scene.lamps.map((l,j)=>({...l,dim:j===i?dim:0}));
        const out=solve({...scene,lamps});
        cache.set(dim,sky?out.directions.map(d=>d.L):out.lux);
      }
      const v=cache.get(dim)[r.index];
      check(Number.isFinite(v),'Unsupported measurement direction or receiver');
      return v;
    };
    if(r.quantity==='contrast') check([r.a,r.b].every(v=>Array.isArray(v)&&v.length===scene.lamps.length&&
      v.every(x=>Number.isFinite(x)&&x>=0&&x<=1)),'Provide both switching states');
    const basis=scene.lamps.map((_,i)=>r.quantity==='contrast'?predict(i,r.a)-predict(i,r.b):predict(i));
    rows.push({...r,background,basis});
  }
  const training=rows.filter(r=>r.role==='calibration');
  const fit=training.length?fitScales(training.map(r=>r.basis),training.map(r=>r.measured-r.background),
    study.covariance??training.map((r,i)=>training.map((_,j)=>i===j?r.sigma**2:0)),study.prior):null;
  const evaluations=rows.filter(r=>r.role==='evaluation').map(r=>{
    const predicted=r.background+(fit?dot(r.basis,fit.scales):sum(r.basis));
    const u=r.modelSigma??0,cov=r.crossCovariance??0;
    check(Number.isFinite(u)&&u>=0&&Number.isFinite(cov)&&Math.abs(cov)<=u*r.sigma,'Invalid prediction uncertainty');
    if(r.interval) check(r.interval.length===2&&r.interval.every(Number.isFinite)&&r.interval[1]>=r.interval[0]&&r.intervalSource,'Document predictive interval source');
    return {...r,predicted,error:predicted-r.measured,residualSigma:Math.sqrt(Math.max(0,r.sigma**2+u**2-2*cov))};
  });
  const rng=randomStream(seed);
  const boot=evaluations.length>=2?Array.from({length:500},()=>metrics(evaluations.map(()=>evaluations[Math.floor(rng()*evaluations.length)]))):[];
  return {fit,excluded,evaluations,metrics:evaluations.length?metrics(evaluations):null,
    bootstrap:Object.fromEntries(['bias','mae','rmse'].map(k=>[k,summary(boot.map(b=>b[k]))]))};
}
