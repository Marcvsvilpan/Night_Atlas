import { makeStudy, demoStudy, version, fingerprint } from '../research/study.js';
import { parseIes, parseLdt } from '../research/photometry.js';
import { revision } from '../research/revision.js';
import { readScene } from '../model/installation.js';

const get=id=>document.getElementById('lab-'+id);
const fmt=x=>typeof x==='number'?Number(x.toPrecision(4)).toString():x??'—';
const help={
  transport:'Integrate the visible hemisphere. The detector samples a circular field around the selected target.',
  uncertainty:'Sample the study ranges. Check the interval endpoints across batches before drawing conclusions.',
  optimize:'Choose the least radiance among feasible designs, then test it on fresh draws. Limits apply jointly to all receivers.',
  field:'Fit nonnegative lamp scales on calibration sessions. Evaluate errors only on independent sessions. Import matched observations in the study JSON.',
  benchmark:'Check analytic cases, supplied references and sensitivity to doubling the path steps.'
};
function add(parent,tag,text){
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  parent.append(el);
  return el;
}
// Keep native MathML and full-precision table cells at a readable scale.
// Only add a tab stop and scrolling instructions when the content overflows.
function watchWidths(root, selector) {
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(entries => {
    for (const {target} of entries) {
      if (!target.clientWidth) continue;
      const wide = target.scrollWidth > target.clientWidth + 1;
      target.classList.toggle('scrollable-data', wide);
      target.tabIndex = wide ? 0 : -1;
      if (wide) target.setAttribute('aria-describedby', 'scroll-help');
      else target.removeAttribute('aria-describedby');
    }
  });
  root.querySelectorAll(selector).forEach(el => observer.observe(el));
  return observer;
}
function table(headers,rows){
  const wrap=add(get('out'),'div');
  wrap.className='lab-table';
  wrap.setAttribute('role','region');
  wrap.setAttribute('aria-label',headers.join(', '));
  const t=add(wrap,'table'),head=add(t,'thead'),tr=add(head,'tr');
  headers.forEach(h=>add(tr,'th',h).scope='col');
  const body=add(t,'tbody');
  for(const row of rows){
    const r=add(body,'tr');
    row.forEach((value, column) => {
      const label = fmt(value);
      // A quantity may wrap, but its compound SI unit should stay together.
      const unit = column === 0 && typeof label === 'string' && label.match(/ · (W m⁻²(?: sr⁻¹)?|sr)$/);
      if (!unit) add(r, 'td', label);
      else {
        const cell = add(r, 'td', label.slice(0, unit.index) + ' ');
        add(cell, 'span', unit[0].trim()).className = 'quantity-unit';
      }
    });
  }
}
function skyMap(sky,grid){
  const canvas=add(get('out'),'canvas');
  canvas.width=canvas.height=600;
  canvas.setAttribute('role','img');
  const ctx=canvas.getContext('2d');
  const max=sky.cells.reduce((m,c)=>Math.max(m,c.L??0),0);
  const masked=sky.cells.filter(c=>c.L===null).length;
  const maximum=masked===sky.cells.length?'No unmasked cells.':`Maximum ${fmt(max)} W m⁻² sr⁻¹.`;
  canvas.setAttribute('aria-label',`Sky radiance looking up, north up and east left. ${maximum} ${masked} of ${sky.cells.length} cells are masked. Cell values are available in the raw results.`);
  ctx.translate(300,300);
  sky.cells.forEach(({mu,azimuth,L})=>{
    if(L===null) return;
    const r=x=>260*Math.sqrt(Math.max(0,1-x)), a=-Math.PI/2-azimuth*Math.PI/180;
    const w=Math.PI/grid.sectors, h=.5/grid.rings;
    ctx.beginPath();
    ctx.arc(0,0,r(mu-h),a-w,a+w);
    ctx.arc(0,0,r(mu+h),a+w,a-w,true);
    ctx.closePath();
    const v=max?Math.asinh(25*L/max)/Math.asinh(25):0;
    ctx.fillStyle='rgb('+[19+236*v,40+153*v,73+45*v].join(',')+')';
    ctx.fill();
  });
  ctx.fillStyle='#eee';ctx.font='22px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [d,x,y] of [['N',0,-282],['E',-282,0],['S',0,282],['W',282,0]]) ctx.fillText(d,x,y);
  add(get('out'),'p','Sky radiance · navy to amber, asinh scale from 0 to '+fmt(max)+' W m⁻² sr⁻¹. Black gaps are masked.');
}
function fieldPlots(rows,study){
  const {scene,measurement}=study;
  const ground=measurement.units==='lx';
  const coords=rows.map(({index})=>{
    if(ground)return scene.receivers[index];
    const d=scene.directions[index],a=d.azimuth*Math.PI/180,r=90-d.altitude;
    return [-r*Math.sin(a),r*Math.cos(a)];
  });
  const range=values=>values.reduce(([lo,hi],x)=>[Math.min(lo,x),Math.max(hi,x)],[Infinity,-Infinity]);
  function plot(label,points,diagonal){
    const canvas=add(get('out'),'canvas');
    canvas.width=canvas.height=600;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',label+' '+points.length+' points, numbered in table order. Refer to the preceding table for values.');
    const ctx=canvas.getContext('2d');
    const [left,right]=range(points.map(p=>p[0])),[bottom,top]=range(points.map(p=>p[1]));
    const span=(diagonal?Math.max(right,top)-Math.min(left,bottom):Math.max(right-left,top-bottom))||1;
    const cx=diagonal?(Math.max(right,top)+Math.min(left,bottom))/2:(left+right)/2;
    const cy=diagonal?cx:(top+bottom)/2;
    ctx.strokeStyle='#8893a4';ctx.lineWidth=2;
    ctx.strokeRect(80,60,440,440);
    if(diagonal){
      ctx.beginPath();ctx.moveTo(80,500);ctx.lineTo(520,60);ctx.stroke();
    }
    ctx.fillStyle='#eee';ctx.font='20px system-ui';ctx.textAlign='center';
    for(let i=-1;i<=1;i++){
      ctx.fillText(fmt(cx+i*span/2),300+200*i,535,140);
      ctx.fillText(fmt(cy+i*span/2),40,288-200*i,72);
    }
    points.forEach(([x,y],i)=>{
      const px=300+400*(x-cx)/span,py=280-400*(y-cy)/span;
      ctx.fillStyle=rows[i].error>0?'#ffc078':rows[i].error<0?'#79c8ff':'#ddd';
      ctx.beginPath();ctx.arc(px,py,9,0,2*Math.PI);ctx.fill();
      ctx.fillText(i+1,px,py-15);
    });
    add(get('out'),'p',label);
  }
  add(get('out'),'p','Numbers follow table order. Amber means overprediction, blue means underprediction. Coincident points overlap.');
  plot('Measured (horizontal) and predicted (vertical) · '+measurement.units+'. The diagonal marks agreement.',
    rows.map(r=>[r.measured,r.predicted]),true);
  plot(ground?'Receiver locations · east and north in metres.':'Sky locations · north up, east left, degrees from zenith.',coords,false);
}
function render({study,mode,result:r}){
  const out=get('out');
  out.replaceChildren();
  get('heading').textContent=get('mode').selectedOptions[0].textContent;
  const text=t=>add(out,'p',t);
  if(mode==='transport'){
    table(['Quantity','Prediction'],[
      ['Target · W m⁻² sr⁻¹',r.L??r.directions[0].reason],['Visible mean · W m⁻² sr⁻¹',r.sky.mean],
      ['Visible sky · sr',r.sky.solidAngleSr],['Sky irradiance · W m⁻²',r.sky.irradiance],
      ['Signal electrons',r.electrons],['Target change at 2× steps',r.directions[0].absoluteChange]]);
    skyMap(r.sky,study.scene.grid);
    table(['Receiver','Photopic lx','Scotopic lx'],r.lux.map((x,i)=>[i+1,x,r.scotopicLux[i]]));
    table(['Lamp','Full flux · lm','Upward %'],r.photometry.map((p,i)=>[study.scene.lamps[i].id,p.flux,100*p.upward]));
    text('Local lamp contribution only. Receiver lux includes direct and reflected light. Sky scattering is isotropic with finite local higher orders.');
  } else if(mode==='uncertainty'){
    text(study.assumptions);
    for(const [k,name] of [['lux','First receiver · lx'],['radiance','Target · W m⁻² sr⁻¹']]){
      add(out,'h4',name);
      const d=r[k].distribution;
      if(d) table(['Median','2.5%','97.5%','SD'],[[d.median,d.low,d.high,d.sd]]);
      const paired=r[k].pairedChange;
      if(paired)text('Median paired change · '+fmt(paired.median)+' over '+paired.n+' matched draws.');
      text(r[k].invalid+' unavailable draws out of '+study.samples+'.');
      if(r[k].sobol) table(['Group','First order','Total effect'],r[k].sobol.map(x=>[x.group,x.first,x.total]));
      else text('Sensitivity requires complete draws and nonzero variance.');
    }
    for(const reason of Object.keys(r.errors)) text(reason);
    text('Input uncertainty only. Estimates can fall outside 0–1 with small samples. Inspect bootstrap ranges in the full results.');
  } else if(mode==='optimize'){
    text('Allowed joint failure rate · '+fmt(study.epsilon*100)+'%. Bounds in lux by receiver · '+study.limits.map(pair=>pair.join('–')).join(', ')+'.');
    table(['Design','W','W m⁻² sr⁻¹','Failure %'],r.trials.map(t=>[t.name,t.watts,t.radiance,t.failureRate*100]));
    text(r.selected===null?'No design passed both samples.':'Selected '+r.audit.name+' · '+fmt(100*r.audit.failureRate)+'% violations in the independent check.');
  } else if(mode==='field'){
    const m=r.metrics;
    text('Unit · '+study.measurement.units+' · '+r.excluded.length+' excluded');
    if(r.fit) text('Lamp scale factors · '+r.fit.scales.map(fmt).join(', ')+' · rank '+r.fit.rank+(r.fit.priorDependent?' · depends on prior':''));
    if(m){
      table(['Sessions','Bias','MAE','RMSE','Coverage'],[[m.n,m.bias,m.mae,m.rmse,m.coverage]]);
      table(['Session','Measured','Predicted','Residual'],r.evaluations.map((x,i)=>[(i+1)+' · '+x.session,x.measured,x.predicted,x.error]));
      fieldPlots(r.evaluations,study);
    }else text('No independent evaluation sessions.');
  } else {
    text(r.tests.length+' checks · '+r.failures+' failed.');
    table(['Check','Absolute error','Status'],r.tests.map(x=>[x.name,x.error,x.passed?'Pass':'Fail']));
    text(r.refinement[0].reason??('Target radiance change at twice the path steps · '+fmt(r.refinement[0].absoluteChange)+' W m⁻² sr⁻¹'));
  }
  get('raw').hidden=false;
  get('raw').querySelector('pre').textContent=JSON.stringify(r,null,2);
}

export function initAnalysis(snapshot){
  let study,report,worker,dirty=false;
  watchWidths(document, '#view-methods .method-equation');
  let tableWidths;
  const status=t=>get('status').textContent=t;
  const lamp=()=>study.scene.lamps[Number(get('lamp').value)];
  const pretty=x=>JSON.stringify(x,null,2);
  function clear(){
    tableWidths?.disconnect();
    worker?.terminate(); worker=null; report=null;
    get('run').textContent='Calculate';
    get('download').textContent='Export study';
    get('raw').hidden=true;
    get('heading').textContent='Results';
    get('out').replaceChildren();
    add(get('out'),'p','Choose Calculate to see results here. Calculations run on this device.');
    status('');
  }
  const clean=()=>{if(dirty)throw Error('Apply your JSON edits first.');};
  function showLamp(){
    const l=lamp();
    get('yaw').value=l?.yawDeg??0;get('tilt').value=l?.tiltDeg??0;
    get('photometry').textContent=l?.file??(l?.sourceReading?'Uniform downward intensity from '+l.sourceReading.lux+' lx at full output.':'Cosine-power distribution. Orientation applies to measured tables.');
  }
  const settings={
    n:()=>[study,'samples'],seed:()=>[study,'seed'],yaw:()=>[lamp(),'yawDeg'],tilt:()=>[lamp(),'tiltDeg'],
    steps:()=>[study.scene.grid,'steps'],orders:()=>[study.scene.grid,'orders'],
    rayleigh:()=>[study.scene.atmosphere,'rayleigh'],aerosol:()=>[study.scene.atmosphere,'aerosol']
  };
  function load(data){
    if(data?.version!==version||!data.scene?.lamps?.length||!data.scene.grid||!data.scene.atmosphere||!data.scene.bins?.length)
      throw Error('Place a lamp on the map or choose Try example.');
    clear();study=data;dirty=false;
    get('source').textContent=[study.source,study.utc,study.scene.band,study.scene.lamps.length+' lamp(s)'].join(' · ');
    get('lamp').replaceChildren(...study.scene.lamps.map((l,i)=>new Option(l.id,i)));
    for(const [id,path] of Object.entries(settings)){const [obj,k]=path();get(id).value=obj[k]??0;}
    showLamp();get('json').value=pretty(study);
  }
  const useMap=()=>{
    const {scene,site}=snapshot();
    if(!site)throw Error('Select a valid observing site.');
    load(makeStudy(scene,site));
  };
  const safe=fn=>async e=>{try{await fn(e);}catch(error){status(error.message);}};
  const calculator=document.getElementById('maths-calculator');
  document.getElementById('maths-open').onclick=()=>{
    calculator.open=true;
    calculator.querySelector('summary').focus({preventScroll:true});
  };
  calculator.addEventListener('toggle',safe(()=>{
    if(!calculator.open||study||dirty)return;
    if(snapshot().scene.fixtures.length)useMap();
    else {
      load(demoStudy());
      status('No lamps on the map. The synthetic example is loaded.');
    }
  }));
  get('current').onclick=safe(()=>{clean();useMap();});
  get('demo').onclick=safe(()=>{clean();load(demoStudy());});
  get('lamp').onchange=showLamp;
  const topics={
    transport:['measured-luminaire-photometry','spectral-emission-and-instrument-response',
      'vertical-atmosphere-and-wavelength-dependence','terrain-trees-and-seasonal-shielding',
      'multiple-scattering-and-surface-reflections','all-sky-radiance-and-angular-integration'],
    uncertainty:['monte-carlo-uncertainty-propagation','global-sensitivity-and-interactions'],
    field:['independent-field-validation','inverse-estimation-and-identifiability'],
    optimize:['lighting-design-under-constraints'],
    benchmark:['independent-benchmarks-and-reproducibility']
  };
  function mode(){
    clear();
    const selected=get('mode').value;
    get('help').textContent=help[selected];
    const links=get('equations');
    links.replaceChildren();
    add(links,'span','Equations');
    for(const slug of topics[selected]){
      const heading=document.getElementById('maths-'+slug);
      const link=add(links,'a',heading.querySelector('.maths-index').textContent);
      link.href='#'+heading.id;
      link.title=heading.lastChild.textContent;
      link.setAttribute('aria-label',link.textContent+' '+link.title);
    }
    get('sampling').hidden=!['uncertainty','optimize'].includes(get('mode').value);
  }
  get('mode').onchange=mode;mode();
  get('json').oninput=()=>{clear();dirty=true;status('Apply JSON edits before running.');};
  get('apply').onclick=safe(()=>load(JSON.parse(get('json').value)));
  for(const [id,path] of Object.entries(settings)){
    get(id).onchange=safe(()=>{
      clean();
      const el=get(id),[obj,k]=path();
      if(!el.value||!el.checkValidity()){el.value=obj[k]??0;throw Error('Value outside range');}
      obj[k]=el.valueAsNumber;
      clear();get('json').value=pretty(study);
    });
  }
  for(const id of ['import','ies','spectrum'])get(id).onchange=safe(async e=>{
    const f=e.target.files[0];if(!f)return;
    e.target.value='';
    if(f.size>16e6)throw Error('Maximum file size is 16 MB.');
    const bytes=await f.arrayBuffer(),text=new TextDecoder().decode(bytes);
    const fileHash=await fingerprint(bytes);
    clean();
    if(id==='import'){
      const input=JSON.parse(text);
      if(input.type){const saved=readScene(input);load(makeStudy(saved.scene,saved.observing));}
      else {
        if(input.revision && input.revision!==revision)throw Error('Different model revision. Import the study alone to recalculate.');
        if(input.sha256 && input.sha256!==await fingerprint(new TextEncoder().encode(JSON.stringify(input.study))))
          throw Error('Input fingerprint differs from the exported run.');
        load(input.study??input);
        if(Object.hasOwn(help,input.mode)){get('mode').value=input.mode;mode();}
      }
      return;
    }
    if(!study)throw Error('Choose a study first.');
    if(id==='ies'){
      const parsed=/\.ldt$/i.test(f.name)?parseLdt(text):parseIes(text);
      Object.assign(lamp(),parsed,{file:f.name,fileHash});
      showLamp();clear();get('json').value=pretty(study);
    }else{
      const [header,...lines]=text.trim().split(/\r?\n/);
      if(header.replace(/\s/g,'')!=='nm,weight,filter,qe'||!lines.length)throw Error('Use nm,weight,filter,qe CSV.');
      const bins=lines.map(line=>{
        const values=line.split(',');
        if(values.length!==4||values.some(v=>!v.trim()||!Number.isFinite(+v)))throw Error('Invalid spectrum row.');
        const [nm,weight,filter,qe]=values.map(Number);return {nm,weight,filter,qe};
      });
      study.scene.spectrumHash=fileHash;study.scene.bins=bins;study.scene.band=f.name;
      study.scene.lamps.forEach(l=>delete l.weights);
      load(study);
    }
  });
  get('run').onclick=safe(()=>{
    if(worker){clear();status('Cancelled.');return;}
    clean();
    if(!study) throw Error('Choose a map scene or example first.');
    clear();
    worker=new Worker(new URL('../research/worker.js',import.meta.url),{type:'module'});
    get('run').textContent='Cancel';status('Calculating…');
    worker.onmessage=({data})=>{
      worker.terminate();worker=null;get('run').textContent='Calculate';
      if(data.error){status(data.error);return;}
      report=data;render(report);
      tableWidths=watchWidths(get('out'), '.lab-table');
      get('download').textContent='Export run';status('Complete · '+data.sha256.slice(0,12));
    };
    worker.onerror=()=>{clear();status('Analysis worker failed to load. Reload the page.');};
    worker.postMessage({mode:get('mode').value,study});
  });
  get('download').onclick=safe(()=>{
    clean();if(!study)throw Error('Choose a study first.');
    const url=URL.createObjectURL(new Blob([pretty(report??study)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='night-atlas-'+(report?.mode??'study')+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
}
