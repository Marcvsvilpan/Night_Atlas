import {check,sum,solve} from './transport.js';

export function randomStream(seed) {
  check(Number.isInteger(seed) && seed>=0 && seed<=4294967295,'Use a 32-bit unsigned seed');
  return ()=>{
    seed=(seed+0x6d2b79f5)>>>0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const mean=x=>sum(x)/x.length;
const variance=x=>{const m=mean(x);return sum(x.map(v=>(v-m)**2))/(x.length-1);};
export function summary(x) {
  if(!x.length) return null;
  check(x.every(Number.isFinite),'Non-finite statistical sample');
  const a=x.slice().sort((x,y)=>x-y);
  const q=p=>a[Math.ceil(p*a.length)-1];
  return {n:a.length,median:q(.5),low:q(.025),high:q(.975),sd:x.length>1?Math.sqrt(variance(a)):null};
}

export function indices(rows) {
  if(rows.length<2) return null;
  const v=variance(rows.flatMap(r=>r.slice(0,2)));
  if(!(v>0)) return null;
  // Jansen paired differences. Hybrid retains every A column except group i.
  return rows[0].slice(2).map((_,i)=>({
    first:1-mean(rows.map(r=>(r[1]-r[i+2])**2))/(2*v),
    total:mean(rows.map(r=>(r[0]-r[i+2])**2))/(2*v)
  }));
}

export function vary(s,draw) {
  const lamps=s.lamps.map(l=>({...l,p:[l.p[0],l.p[1],l.p[2]+(draw.heightM??0)],
    efficacyLmW:l.efficacyLmW*(draw.efficacy??1),ufr:l.ufr*(draw.upward??1)}));
  const atmosphere={...s.atmosphere,rayleigh:s.atmosphere.rayleigh*(draw.depth??1),aerosol:s.atmosphere.aerosol*(draw.depth??1)};
  const patches=s.patches.map(b=>({...b,reflectance:b.reflectance*(draw.reflectance??1),
    spectralReflectance:b.spectralReflectance && {...b.spectralReflectance,values:b.spectralReflectance.values.map(v=>v*(draw.reflectance??1))}}));
  const geometry={...s.geometry,buildings:s.geometry.buildings.map(b=>({...b,heightM:b.heightM*(draw.building??1)}))};
  return {...s,lamps,atmosphere,patches,geometry,origin:s.origin.map((v,i)=>v+(draw[['eastM','northM','upM'][i]]??0))};
}

export function sampler(study,seed) {
  const rng=randomStream(seed);
  const groups=Object.entries(study.ranges);
  const valid=['efficacy','upward','heightM','depth','reflectance','building','eastM','northM','upM'];
  const seen=new Set();
  for(const [,group] of groups) for(const [key,pair] of Object.entries(group)){
    check(valid.includes(key) && !seen.has(key) && Array.isArray(pair) && pair.length===2 && pair.every(Number.isFinite),'Invalid or duplicate range: '+key);
    seen.add(key);
  }
  const draw=()=>groups.map(([,group])=>{
    const u=rng();
    return Object.fromEntries(Object.entries(group).map(([k,[lo,hi]])=>[k,lo+(hi-lo)*u]));
  });
  return {names:groups.map(([k])=>k),draw};
}

export function uncertainty(study) {
  const {scene,seed,samples,alternative}=study;
  check(Number.isInteger(samples)&&samples>=2&&samples<=100000,'Use 2–100000 draws');
  if(alternative){
    const pairedKey=s=>[s.receivers[0],s.origin,s.directions[0].azimuth,s.directions[0].altitude,
      s.geometry.frame,s.band,s.bins.map(b=>[b.nm,b.filter])];
    check(JSON.stringify(pairedKey(scene))===JSON.stringify(pairedKey(alternative)),
      'Paired studies require matching receiver, observer, frame, direction and band');
  }
  const {names,draw}=sampler(study,seed);
  const values={lux:[],radiance:[]}, differences={lux:[],radiance:[]}, rows={lux:[],radiance:[]};
  const errors=new Map();
  function evaluate(scene,groups) {
    try {
      const out=solve(vary(scene,Object.assign({},...groups)));
      if(out.L===null) {
        const reason=out.directions[0].reason;
        errors.set(reason,(errors.get(reason)??0)+1);
      }
      return {lux:out.lux[0],radiance:out.L};
    } catch(e) {errors.set(e.message,(errors.get(e.message)??0)+1);return {};}
  }
  for(let m=0;m<samples;m++){
    const a=draw(),b=draw(),base=evaluate(scene,a),other=evaluate(scene,b);
    const mixed=names.map((_,i)=>evaluate(scene,a.map((v,j)=>i===j?b[i]:v)));
    const alt=alternative && evaluate(alternative,a);
    for(const k of Object.keys(values)){
      if(Number.isFinite(base[k])) values[k].push(base[k]);
      if(alt && [base[k],alt[k]].every(Number.isFinite)) differences[k].push(alt[k]-base[k]);
      const row=[base[k],other[k],...mixed.map(v=>v[k])];
      if(row.every(Number.isFinite)) rows[k].push(row);
    }
  }
  const rng=randomStream((seed^0x9313)>>>0);
  const result={errors:Object.fromEntries(errors)};
  for(const k of Object.keys(values)){
    const data=rows[k];
    const estimates=data.length===samples ? indices(data):null;
    const bootstrap=estimates?Array.from({length:100},()=>indices(data.map(()=>data[Math.floor(rng()*samples)]))).filter(Boolean):[];
    result[k]={distribution:summary(values[k]),invalid:samples-values[k].length,
      batches:[summary(values[k].slice(0,Math.floor(values[k].length/2))),summary(values[k].slice(Math.floor(values[k].length/2)))],
      pairedChange:summary(differences[k]),sobol:estimates && names.map((group,i)=>({group,...estimates[i],
        bootstrapTotal:summary(bootstrap.map(b=>b[i].total)),bootstrapFirst:summary(bootstrap.map(b=>b[i].first))}))};
  }
  return result;
}

export function optimize(study) {
  const {scene,designs,limits,epsilon,samples,seed}=study;
  check(Array.isArray(designs)&&designs.length>0&&designs.length<=100 && limits.length===scene.receivers.length &&
    limits.every(pair=>pair.length===2&&pair.every(Number.isFinite)&&pair[0]>=0&&pair[1]>=pair[0]) &&
    Number.isFinite(epsilon)&&epsilon>=0&&epsilon<1&&Number.isInteger(samples)&&samples>=2&&samples<=100000,'Check designs, joint risk, sample count and receiver bounds');
  const weights=scene.directions.map(d=>d.weight??1);
  check(weights.every(w=>Number.isFinite(w)&&w>=0)&&sum(weights)>0,'Invalid direction weights');
  function score(design,runSeed) {
    const {draw}=sampler(study,runSeed);
    check(design.name && (design.lamps || (design.factors?.length===scene.lamps.length &&
      design.factors.every(v=>Number.isFinite(v)&&v>=0&&v<=1))),'Specify a named design with lamps or dimming factors');
    const lamps=design.lamps??scene.lamps.map((l,i)=>({...l,dim:l.dim*design.factors[i]}));
    let failures=0, objective=0;
    for(let i=0;i<samples;i++){
      const out=solve(vary({...scene,lamps},Object.assign({},...draw())));
      if(out.lux.some((v,j)=>v<limits[j][0]||v>limits[j][1])) failures++;
      check(out.directions.every((d,i)=>!weights[i]||Number.isFinite(d.L)),'Design requires visible weighted directions');
      objective+=sum(out.directions.map((d,i)=>weights[i]*d.L))/sum(weights);
    }
    return {name:design.name, watts:sum(lamps.map(l=>l.wattage*l.dim)),radiance:objective/samples,
      failureRate:failures/samples,feasible:failures/samples<=epsilon};
  }
  const trials=designs.map((d,index)=>({...score(d,seed),index}));
  const best=trials.filter(d=>d.feasible).sort((a,b)=>a.radiance-b.radiance||a.watts-b.watts)[0];
  const audit=best?score(designs[best.index],(seed^0xa62053)>>>0):null;
  return {trials,audit,selected:audit?.feasible?best.index:null};
}
