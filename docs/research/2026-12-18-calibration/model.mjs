import assert from 'node:assert/strict';

export const N = 72, M = 12, step = N/M;
export const seq = n => Array.from({length:n}, (_,i)=>i);
export const sum = xs => xs.reduce((a,b)=>a+b,0);
export const mean = xs => sum(xs)/xs.length;
export const close = (x,y) => assert.ok(Math.abs(x-y)<1e-8, x+' != '+y);
export const scale = (h=7,n=0,r0=5) => [8,12].map(r=>(Math.hypot(r0,h)/Math.hypot(r,h))**(3+n));
export const level = ([,x,y]) => (mean(x)+mean(y))/2;
export const mix = (x,y,t) => x+(y-x)*t;
export const regular = k => Array(k).fill(M/k);

export function blocks(profiles,threshold=0.02) {
  const shape = profiles.map(p=>p.h7[0].map(x=>x/mean(p.h7[0])));
  const groups = seq(profiles.length);
  profiles.forEach((p,i)=>{
    for(let j=0;j<i;j++){
      const q=profiles[j];
      const rms=Math.sqrt(mean(shape[i].map((x,t)=>(x-shape[j][t])**2)));
      if(p.code===q.code || p.test===q.test || rms<threshold) {
        const a=groups[i],b=groups[j];
        groups.forEach((g,t)=>{ if(g===b) groups[t]=a; });
      }
    }
  });
  return [...new Set(groups)].map(g=>profiles.filter((p,i)=>groups[i]===g));
}

export function direction(grid,s) {
  const [ref,...targets]=grid;
  const rows=seq(N).map(i=>{
    const j=(i+N/4)%N;
    const scores=targets.map((ring,t)=>{
      const x=ring[i],y=ring[j],a=ref[i]*s[t],b=ref[j]*s[t];
      const same=(Math.abs(x-a)+Math.abs(y-b))/2;
      const cross=(Math.abs(x-b)+Math.abs(y-a))/2;
      const overlap=Math.max(0,Math.min(Math.max(x,y),Math.max(a,b))-Math.max(Math.min(x,y),Math.min(a,b)));
      close(cross-same,Math.sign((a-b)*(x-y))*overlap);
      return {same,cross};
    });
    return ['same','cross'].map(k=>mean(scores.map(v=>v[k])));
  });
  const same=mean(rows.map(r=>r[0])),cross=mean(rows.map(r=>r[1]));
  return {same,cross,random:(same+cross)/2,losses:rows.filter(([a,b])=>a>b+1e-8).length,
    wins:rows.filter(([a,b])=>a<b-1e-8).length};
}

export function costs([ref,...targets],s) {
  return seq(M+1).map(g=>{
    let error=0;
    for(let start=0;start<N;start++){
      const a=ref[start],b=ref[(start+g*step)%N];
      for(let j=0;j<g*step;j++){
        const v=mix(a,b,j/(g*step)),i=(start+j)%N;
        error+=Math.abs(v*s[0]-targets[0][i])+Math.abs(v*s[1]-targets[1][i]);
      }
    }
    return error/(2*N*N);
  });
}
export const score=(cost,gaps)=>sum(gaps.map(g=>cost[g]));
export function optimal(cost,k) {
  assert.ok(Number.isInteger(k) && k>=1 && k<=M);
  let prev=[{value:0,gaps:[]}];
  for(let n=1;n<=k;n++){
    const next=[];
    for(let j=n;j<=M;j++) for(let g=1;g<=j-n+1;g++){
      const sub=prev[j-g];
      if(!sub) continue;
      const value=sub.value+cost[g];
      if(!next[j] || value<next[j].value-1e-12)
        next[j]={value,gaps:[...sub.gaps,g]};
    }
    prev=next;
  }
  return prev[M];
}

export const subsets=Array.from({length:M+1},()=>[]);
for(let mask=1;mask<2**M;mask++){
  const a=seq(M).filter(i=>mask&(1<<i));
  subsets[a.length].push(a.map((x,j)=>(a[j+1]??a[0]+M)-x));
}

export function predict(gaps,readings,s){
  assert.equal(sum(gaps),M); assert.equal(readings.length,gaps.length);
  const a=gaps.flatMap((g,i)=>seq(g*step).map(j=>
    ((g*step-j)*readings[i]+j*readings[(i+1)%readings.length])/(g*step)));
  return s.map(scale=>a.map(v=>scale*v));
}
export function trial(grid,gaps,s,offset,read) {
  let index=offset;
  const values=gaps.map(g=>{
    const v=read(index%N);
    index+=g*step;
    return v;
  });
  return mean(predict(gaps,values,s).map((ring,t)=>
    mean(ring.map((v,i)=>Math.abs(v-grid[t+1][(offset+i)%N])))));
}
