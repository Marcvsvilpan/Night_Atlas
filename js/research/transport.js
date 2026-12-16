import { directionEnu, intersectRay, intersectSegment, validateGeometry, skylineElevation } from '../model/scene-geometry.js';
import { intensityProfile } from './photometry.js';
import { photopic, scotopic } from './vision.js';

export function check(ok, message) { if (!ok) throw new RangeError(message); }
export const sum = xs => xs.reduce((a,b)=>a+b,0);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const at = (p,d,t) => p.map((v,i)=>v+t*d[i]);
const vec = a => Array.isArray(a) && a.length===3 && a.every(Number.isFinite);
const unit = a => vec(a) && Math.abs(dot(a,a)-1)<1e-6;
const positive = x => Number.isFinite(x) && x>0;
const fraction = x => Number.isFinite(x) && x>=0 && x<=1;
const count = (x,max) => Number.isInteger(x) && x>=1 && x<=max;
const pi = Math.PI;

// Exact segment fraction inside an axis-aligned layer or foliage box.
function portion(p,q,min,max) {
  let lo=0, hi=1;
  for(let i=0;i<3;i++){
    const d=q[i]-p[i];
    if(!d){ if(p[i]<min[i] || p[i]>max[i]) return 0; continue; }
    const a=(min[i]-p[i])/d,b=(max[i]-p[i])/d;
    lo=Math.max(lo,Math.min(a,b)); hi=Math.min(hi,Math.max(a,b));
  }
  return Math.max(0,hi-lo);
}

export function atmosphere(a, nm, foliage=[]) {
  const {rayleigh, aerosol, alpha=1.3, molecularHeight=8000, aerosolHeight=1200,
    albedo=1, clouds=[]} = a;
  check([rayleigh,aerosol,albedo].every(fraction) && [molecularHeight,aerosolHeight].every(positive) &&
    Number.isFinite(alpha) && Math.abs(alpha)<=6,'Invalid atmospheric profile');
  const components=[[rayleigh*(nm/555)**-4,molecularHeight],[aerosol*(nm/555)**-alpha,aerosolHeight]];
  for(const c of clouds) check(Number.isFinite(c.base) && positive(c.depth) && positive(c.extinction),'Invalid cloud layer');
  for(const b of foliage) check(vec(b.min) && vec(b.max) && b.min.every((x,i)=>x<b.max[i]) &&
    Number.isFinite(b.density) && b.density>=0 && Number.isFinite(b.k) && b.k>=0,'Invalid canopy box');
  return {
    beta(z) {
      return albedo*(sum(components.map(([tau,H])=>tau/H*Math.exp(-z/H)))+
        sum(clouds.map(c=>z>=c.base && z<c.base+c.depth?c.extinction:0)));
    },
    transmission(p,q,r) {
      const dz=Math.abs(p[2]-q[2]), z=Math.min(p[2],q[2]);
      let avg=0;
      for(const [tau,H] of components) avg+=tau*Math.exp(-z/H)*(dz ? -Math.expm1(-dz/H)/dz : 1/H);
      for(const c of clouds) avg+=c.extinction*portion(p,q,[-Infinity,-Infinity,c.base],[Infinity,Infinity,c.base+c.depth]);
      for(const b of foliage) avg+=b.k*b.density*portion(p,q,b.min,b.max);
      return Math.exp(-r*avg);
    }
  };
}

function opaque(rects,g,p,q) {
  if(g.buildings.length && intersectSegment(g,p,q)) return true;
  if(!rects.length) return false;
  const delta=sub(q,p);
  return rects.some(b=>{
    const den=dot(delta,b.normal);
    if(Math.abs(den)<1e-12) return false;
    const t=dot(sub(b.center,p),b.normal)/den;
    if(t<=1e-8 || t>=1-1e-8) return false;
    const v=sub(at(p,delta,t),b.center);
    return Math.abs(dot(v,b.across))<=b.widthM/2 && Math.abs(dot(v,b.along))<=b.lengthM/2;
  });
}

// Power emitted per node, in watts. A patch emits into its normal hemisphere.
// A volume element scatters isotropically. Its effective area is beta_s * volume.
function nodesFor(s,air,g,bin) {
  const nodes=[];
  const {patchSteps:n,airSteps:m,radius}=s.grid;
  for(const b of s.patches) {
    check(vec(b.center) && unit(b.normal) && unit(b.across) && unit(b.along) &&
      [dot(b.normal,b.across),dot(b.normal,b.along),dot(b.across,b.along)].every(x=>Math.abs(x)<1e-6)
      && positive(b.widthM) && positive(b.lengthM),'Invalid surface basis');
    if(b.spectralReflectance) check(b.spectralReflectance.values?.length===s.bins.length &&
      b.spectralReflectance.values.every(fraction),'Match surface reflectance to the spectral bins');
    const rho=b.spectralReflectance?.values?.[bin] ?? b.reflectance;
    check(fraction(rho),'Invalid reflectance');
    for(let i=0;i<n;i++) for(let j=0;j<n;j++){
      const p=at(at(b.center,b.across,((i+.5)/n-.5)*b.widthM),b.along,((j+.5)/n-.5)*b.lengthM);
      nodes.push({p,normal:b.normal,area:b.widthM*b.lengthM/n**2,rho});
    }
  }
  if(m && s.grid.orders>1){
    const dx=2*radius/m;
    for(let i=0;i<m;i++) for(let j=0;j<m;j++) for(let k=0;k<m;k++){
      const p=[s.origin[0]-radius+dx*(i+.5),s.origin[1]-radius+dx*(j+.5),s.origin[2]+dx*(k+.5)];
      if(g.buildings.length && intersectRay(g,p,[0,0,1])?.observerInside) continue;
      const area=air.beta(p[2])*dx**3;
      if(area>0) nodes.push({p,area,rho:1,soft:dx/2});
    }
  }
  return nodes;
}

function kernel(source,to,normal,air,s,g) {
  const d=sub(to,source.p), r=Math.hypot(...d);
  if(r<1e-7) {
    if(source.lamp) throw new Error('Quadrature point coincides with lamp. Refine the grid or move the receiver.');
    return 0;
  }
  const u=d.map(x=>x/r);
  const incidence=normal ? Math.max(0,-dot(u,normal)) : 1;
  if(!incidence) return 0;
  const emission=source.lamp ? source.lamp.intensity(u) :
    source.normal ? Math.max(0,dot(u,source.normal))/pi : 1/(4*pi);
  if(!emission || opaque(s.patches,g,source.p,to)) return 0;
  return emission*incidence*air.transmission(source.p,to,r)/Math.max(r,source.soft??0)**2;
}

export function exchange(primary,matrix,orders) {
  let next=primary.slice();
  const total=primary.slice(), history=[sum(primary)];
  for(let k=1;k<orders;k++){
    next=matrix.map(row=>sum(row.map((v,i)=>v*next[i])));
    next.forEach((v,i)=>{total[i]+=v;});
    history.push(sum(next));
  }
  return {total,history};
}

function prepareBin(s,g,lamps,bin,k) {
  const air=atmosphere(s.atmosphere,bin.nm,s.foliage);
  const nodes=nodesFor(s,air,g,k);
  const direct=lamps.map(l=>({...l,power:l.power[k]}));
  const incident=(sources,p,n)=>sum(sources.map(src=>src.power*kernel(src,p,n,air,s,g)));
  const primary=nodes.map(b=>b.area*b.rho*incident(direct,b.p,b.normal));
  const matrix=nodes.map(b=>nodes.map(a=>a===b ? 0 : b.area*b.rho*kernel(a,b.p,b.normal,air,s,g)));
  const emitted=sum(direct.map(l=>l.power));
  const maxTransfer=Math.max(0,...nodes.map((_,i)=>sum(matrix.map(row=>row[i]))));
  check(maxTransfer<=1+1e-6 && sum(primary)<=emitted*(1+1e-6),'Energy budget exceeded. Refine patch or air discretization.');
  const {total,history}=exchange(primary,matrix,s.grid.orders);
  // A line-of-sight scattering event consumes one atmospheric order.
  const secondary=nodes.map((node,i)=>({...node,power:node.normal?total[i]:0}));
  const airPower=s.grid.orders>1 ? exchange(primary,matrix,s.grid.orders-1).total : [];
  const sources=[...direct,...secondary,...nodes.flatMap((b,i)=>b.normal?[]:[{...b,power:airPower[i]}])];
  const receiverIrradiance=s.receivers.map(p=>incident([...direct,...secondary],p,[0,0,1]));
  function sky(u,steps) {
    // Geometric spacing resolves the lamp neighbourhood without uniform kilometre steps.
    const extent=Math.min(s.grid.maxRange,(s.grid.top-s.origin[2])/u[2]);
    let L=0, left=0;
    const log=Math.log1p(extent);
    for(let i=1;i<=steps;i++){
      const right=Math.expm1(log*i/steps), r=(left+right)/2;
      const p=at(s.origin,u,r);
      L+=incident(sources,p,null)*air.beta(p[2])*air.transmission(s.origin,p,r)*(right-left)/(4*pi);
      left=right;
    }
    return L;
  }
  return {sky, receiverIrradiance, budget:{emittedW:emitted,maxTransfer,successiveW:history}};
}

export function integrateSky(cells) {
  const dOmega=2*pi/cells.length;
  const visible=cells.filter(c=>c.L!==null);
  return {solidAngleSr:visible.length*dOmega, mean:visible.length?sum(visible.map(c=>c.L))/visible.length:null,
    irradiance:sum(visible.map(c=>c.L*c.mu))*dOmega};
}

export function solve(s,full=false) {
  const {origin,grid,bins,detector}=s;
  check(vec(origin) && s.receivers.length && s.receivers.every(vec) && s.lamps.length,'Set an observer, a receiver and at least one lamp');
  check(count(grid.steps,4096) && count(grid.rings,90) && count(grid.sectors,360) && count(grid.orders,20) &&
    count(grid.patchSteps,16) && count(grid.airSteps,8) && positive(grid.radius) && Number.isFinite(grid.top) && grid.top>origin[2] &&
    positive(grid.maxRange) && s.patches.length*grid.patchSteps**2+grid.airSteps**3<=600,'Invalid grid or more than 600 transport nodes');
  check(bins.length && bins.length<=401 && bins.every(({nm,weight,filter,qe},i)=>Number.isInteger(nm) && nm>=380 && nm<=780 &&
    (!i||nm>bins[i-1].nm) && fraction(filter) && fraction(qe) && Number.isFinite(weight) && weight>=0),'Check spectral grid, filter and QE');
  check(positive(detector.areaM2) && positive(detector.seconds) && positive(detector.coneDeg) && detector.coneDeg<=90,'Invalid detector');
  const g=validateGeometry({...s.geometry,buildings:[...s.geometry.buildings,...s.terrain]});
  check(g.buildings.every(b=>b.heightM!==null),'Missing terrain or building heights');
  function clear(p){return !g.buildings.length || !intersectRay(g,p,[0,0,1])?.observerInside;}
  check([origin,...s.receivers].every(clear),'Observer or receiver inside an opaque solid');
  const lamps=s.lamps.map(l=>{
    check(vec(l.p) && clear(l.p) && [l.wattage,l.efficacyLmW].every(positive) && fraction(l.ufr) && fraction(l.dim) &&
      [l.yawDeg??0,l.tiltDeg??0].every(Number.isFinite),'Check lamp position, orientation and output');
    const lamp=intensityProfile(l,full);
    const weights=l.weights??bins.map(b=>b.weight);
    check(weights.length===bins.length && weights.every(v=>Number.isFinite(v)&&v>=0),'Invalid lamp spectrum');
    const norm=683*sum(bins.map((b,k)=>weights[k]*photopic[b.nm-380]));
    check(positive(norm),'Spectrum needs positive photopic flux');
    const power=weights.map(w=>lamp.flux*l.dim*w/norm);
    check(power.every(Number.isFinite),'Non-finite lamp power');
    return {p:l.p,lamp,power};
  });
  const models=bins.map((b,k)=>prepareBin(s,g,lamps,b,k));
  const lux=s.receivers.map((_,j)=>683*sum(models.map((m,i)=>photopic[bins[i].nm-380]*m.receiverIrradiance[j])));
  const scotopicLux=s.receivers.map((_,j)=>1700*sum(models.map((m,i)=>scotopic[bins[i].nm-380]*m.receiverIrradiance[j])));
  function blocked(u) {
    return !!intersectRay(g,origin,u) || opaque(s.patches,g,origin,at(origin,u,grid.maxRange));
  }
  const radiance=values=>sum(values.map((v,i)=>v*bins[i].filter));
  const directions=s.directions.map(d=>{
    check(Number.isFinite(d.azimuth) && Number.isFinite(d.altitude) && Math.abs(d.altitude)<=90,'Invalid sky coordinates');
    const u=directionEnu(d.azimuth,d.altitude);
    if(d.altitude<=0 || blocked(u)) return {L:null,reason:d.altitude<=0?'Below horizon':'Obstructed'};
    const values=models.map(m=>m.sky(u,grid.steps));
    if(!full) return {L:radiance(values)};
    const refined=radiance(models.map(m=>m.sky(u,grid.steps*2)));
    return {L:radiance(values),spectral:values,refined,absoluteChange:Math.abs(refined-radiance(values)),
      skylineDeg:skylineElevation(g,origin,d.azimuth)};
  });
  check(directions.length>0,'Missing sky direction');
  check([...lux,...scotopicLux].every(Number.isFinite) && directions.every(d=>d.L===null||Number.isFinite(d.L)),'Non-finite transport result');
  const result={lux,scotopicLux,directions,L:directions[0].L};
  if(!full) return result;
  const cells=[];
  for(let i=0;i<grid.rings;i++) for(let j=0;j<grid.sectors;j++){
    const mu=(i+.5)/grid.rings,azimuth=360*(j+.5)/grid.sectors;
    const u=directionEnu(azimuth,Math.asin(mu)*180/pi);
    cells.push({mu,azimuth,L:blocked(u)?null:radiance(models.map(m=>m.sky(u,grid.steps)))});
  }
  const axis=directionEnu(s.directions[0].azimuth,s.directions[0].altitude);
  let electrons=0;
  const n=detector.rings??3;
  check(count(n,20),'Invalid detector grid');
  const cap=1-Math.cos(detector.coneDeg*pi/180);
  const horizontal=directionEnu(s.directions[0].azimuth+90,0);
  const vertical=directionEnu(s.directions[0].azimuth,s.directions[0].altitude+90);
  for(let i=0;i<n;i++) for(let j=0;j<4*n;j++){
    const mu=1-cap*(i+.5)/n, r=Math.sqrt(1-mu**2),phi=2*pi*(j+.5)/(4*n);
    const u=axis.map((v,k)=>mu*v+r*(horizontal[k]*Math.cos(phi)+vertical[k]*Math.sin(phi)));
    if(u[2]<=0 || blocked(u)) continue;
    electrons+=sum(models.map((m,k)=>m.sky(u,grid.steps)*bins[k].filter*bins[k].qe*bins[k].nm*1e-9))*
      mu*(2*pi*cap/(4*n*n))*detector.areaM2*detector.seconds/(6.62607015e-34*299792458);
  }
  return {...result,sky:{...integrateSky(cells),cells},electrons,
    budgets:models.map(m=>m.budget),photometry:lamps.map(({lamp:{intensity,...summary}})=>summary)};
}
