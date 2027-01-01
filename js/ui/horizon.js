import { positionAngles } from '../../data/catalogues/position-angles.js?v=95b15c103252';
import { Observer, Rotation_EQJ_HOR } from '../vendor/astronomy-engine.js?v=95b15c103252';
import { TARGETS, targetDirection } from '../model/observing-model.js?v=95b15c103252';
import { directionEnu, emptyGeometry, pointInFootprint } from '../model/scene-geometry.js?v=95b15c103252';
import { lampInSkyGeometry, skyGeometry } from '../model/scene-geometry-adapters.js?v=95b15c103252';
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, wrapLongitude } from '../model/atlas-utils.js?v=95b15c103252';
import { insideMapFootprint } from '../model/dark-spots.js?v=95b15c103252';
import { isMountedSky, skyPatches } from '../model/surface-sky.js?v=95b15c103252';
import { emittedLumens } from '../model/lamp-output.js?v=95b15c103252';
import { defaultTelescope, telescopeOptics } from '../model/telescope.js?v=95b15c103252';

const rad = Math.PI / 180;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const vector = body => directionEnu(body.azimuthDeg, body.altitudeDeg);
const planets = Object.values(TARGETS).filter(t => t.kind === 'planet');

export function skyline(scene, site, tiles) {
  const buildings = [], mapped = [];
  let inside = false;
  if (scene.geometry) {
    buildings.push(...skyGeometry(scene.geometry, site).buildings.filter(b => b.heightM != null));
  } else {
    const scale = metresPerDegreeLon(site.latitudeDeg);
    const local = ([lon, lat]) => [wrapLongitude(lon - site.longitudeDeg) * scale, (lat - site.latitudeDeg) * METRES_PER_DEGREE_LAT];
    for (const { id, ring, holes = [], heightM, baseM = 0 } of tiles) {
      const footprint = ring.map(local);
      if (footprint.length < 3) continue;
      const wall = { id, footprint, heightM, baseM: baseM - (site.h_observer ?? 0),
        left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
      if (wall.baseM + heightM <= 0) continue;
      for (const [x,y] of footprint) {
        wall.left = Math.min(wall.left,x);
        wall.right = Math.max(wall.right,x);
        wall.bottom = Math.min(wall.bottom,y);
        wall.top = Math.max(wall.top,y);
      }
      const reach = Math.max(800, 6 * (wall.baseM + heightM));
      if (wall.left > reach || wall.right < -reach || wall.bottom > reach || wall.top < -reach) continue;
      wall.holes = holes.map(r => r.map(local));
      if (wall.baseM <= 0 && insideMapFootprint(wall,[0,0])) {
        // A map pin can be a landmark centroid, with no known observing height.
        inside = true;
        buildings.length = mapped.length = 0;
        break;
      }
      buildings.push(wall);
      for (const hole of wall.holes) buildings.push({ footprint:hole, heightM, baseM:wall.baseM });
      mapped.push(wall);
    }
  }
  const surfaces = scene.geometry?.rectangles ?? scene.surfaces ?? [];
  const frame = scene.geometry ?? (isMountedSky(scene.skyModel) ? emptyGeometry(site) : null);
  for (const p of skyPatches(surfaces, site, frame)) {
    if (p.kind !== 'facade') continue;
    const footprint = [-1,1].map(s => [0,1].map(i => p.center[i] + s * p.across[i] * p.widthM / 2));
    buildings.push({ footprint, baseM:p.center[2] - p.lengthM/2, heightM:p.lengthM });
  }
  const lamps = scene.fixtures.map(lamp => ({
    point: lampInSkyGeometry(lamp, site, scene.geometry ?? emptyGeometry(site)),
    flux: emittedLumens(lamp, scene.dim) * lamp.ufr
  })).filter(lamp => lamp.flux > 0);
  const scope = scene.geometry ? 'Saved geometry' : inside ? 'Inside map footprint · map heights ignored' :
    mapped.length ? 'Approximate map heights' : buildings.length ? 'Saved façades' : 'Open horizon assumed';
  return { buildings, lamps, mapped, scope, inside };
}

export function camera(width, height, yaw, pitch, field) {
  const focal = field ? .39 * Math.min(width, height) / Math.tan(field * rad / 2) : Math.max(.56 * height, .31 * width);
  const sy = Math.sin(yaw * rad), cy = Math.cos(yaw * rad), sp = Math.sin(pitch * rad), cp = Math.cos(pitch * rad);
  function rotate([e,n,u]) {
    const ahead = e * sy + n * cy;
    return [e * cy - n * sy, ahead * sp - u * cp, ahead * cp + u * sp];
  }
  const screen = ([x,y,z]) => [width / 2 + focal * x / z, height / 2 + focal * y / z];
  function project(v) {
    const p = rotate(v);
    if (p[2] <= 0) return null;
    const [x,y] = screen(p);
    return x < -50 || x > width + 50 || y < -50 || y > height + 50 ? null : [x,y];
  }
  return { rotate, screen, project, focal, horizon: height / 2 + focal * Math.tan(pitch * rad) };
}

// Clip walls at the near plane before perspective division.
function drawBuildings(ctx, camera, buildings) {
  const faces = [];
  for (const { footprint, baseM, heightM } of buildings) {
    const roof = baseM + heightM;
    if (roof <= 0) continue;
    for (let i = 0; i < footprint.length; i++) {
      const a = footprint[i], b = footprint[(i + 1) % footprint.length];
      const points = [[...a,baseM],[...b,baseM],[...b,roof],[...a,roof]].map(camera.rotate);
      const clipped = [];
      for (let j = 0; j < 4; j++) {
        const p = points[j], q = points[(j+1)%4];
        if (p[2] >= .01) clipped.push(p);
        if ((q[2] >= .01) !== (p[2] >= .01)) {
          const t = (.01 - p[2]) / (q[2] - p[2]);
          clipped.push(p.map((v,k) => v + t * (q[k] - v)));
        }
      }
      if (!clipped.length) continue;
      const path = clipped.map(camera.screen);
      if (path.every(([x]) => x < 0) || path.every(([x]) => x > ctx.canvas.clientWidth)) continue;
      const distance = Math.hypot(a[0]+b[0], a[1]+b[1]) / 2;
      const haze = Math.min(20, distance / 24) + 3 * Math.cos(2 * Math.atan2(a[0]-b[0],a[1]-b[1]));
      faces.push({ path, distance, haze });
    }
  }
  for (const { path, haze } of faces.sort((a,b) => b.distance - a.distance)) {
    ctx.fillStyle = 'rgb(' + (7+haze) + ' ' + (13+haze) + ' ' + (23+1.5*haze) + ')';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    for (const p of path) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

export function initHorizon(canvas, center, scope) {
  let catalog = [], state, drag, manual, frame;
  const ctx = canvas.getContext('2d');
  let loading;
  function load() {
    loading ??= import('../../data/catalogues/hyg-stars.js?v=95b15c103252').then(({ stars }) => {
      catalog = stars.map(([ra,dec,mag,color,name]) => {
        const a = ra * 15 * rad, d = dec * rad;
        return [Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d),mag,color,name];
      });
      schedule();
    }).catch(() => { loading = null; canvas.setAttribute('aria-description', 'Star catalogue unavailable'); });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = null; draw(); });
  }
  function reset() { manual = null; schedule(); }
  center.onclick = reset;
  scope.onclick = () => { scope.setAttribute('aria-pressed', String(scope.getAttribute('aria-pressed') !== 'true')); reset(); };
  function pan(x, y) {
    if (scope.getAttribute('aria-pressed') === 'true') return;
    if (!Number.isFinite(state?.focal)) return;
    manual = { yaw: (manual?.yaw ?? state.yaw) + x, pitch: clamp((manual?.pitch ?? state.pitch) + y, 0, 89) };
    schedule();
  }
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId);
    drag = event;
  };
  canvas.onpointermove = event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const scale = 1 / (state.focal * rad);
    pan((drag.clientX - event.clientX) * scale, (event.clientY - drag.clientY) * scale);
    drag = event;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = event => {
    const delta = { ArrowRight:[10,0], ArrowLeft:[-10,0], ArrowUp:[0,5], ArrowDown:[0,-5] }[event.key];
    if (delta) { event.preventDefault(); pan(...delta); }
    if (event.key === 'Home') reset();
  };
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !state) return;
    const { position, id, samples, surroundings, site, best } = state;
    const { target, sun, moon } = position;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);
    const fov = Math.min(120, 50 / telescopeOptics(site.telescope ?? defaultTelescope).magnification);
    scope.disabled = target.altitudeDeg <= 0;
    if (scope.disabled) scope.setAttribute('aria-pressed','false');
    const field = scope.getAttribute('aria-pressed') === 'true' ? fov : 0;
    scope.textContent = field ? 'Field ' + Number(field.toPrecision(3)) + '°' : 'Eyepiece';
    const half = Math.atan(h / (2 * Math.max(.56*h,.31*w))) / rad;
    const yaw = manual?.yaw ?? target.azimuthDeg;
    const pitch = field ? target.altitudeDeg : manual?.pitch ?? Math.max(.68 * half, target.altitudeDeg - .35 * half);
    const view = camera(w,h,yaw,pitch,field);
    Object.assign(state, { yaw, pitch, focal: view.focal });
    center.disabled = !manual;
    const { project, horizon } = view;
    const light = clamp((sun.altitudeDeg + 18) / 22, 0, 1);
    const gradient = ctx.createLinearGradient(0,0,0,Math.max(horizon,1));
    gradient.addColorStop(0,'#030815');
    gradient.addColorStop(.52,'#0b1930');
    gradient.addColorStop(.84,'#233753');
    gradient.addColorStop(1,'#886659');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = 'rgba(77,154,219,' + light + ')';
    ctx.fillRect(0,0,w,h);
    const circle = (x,y,r,color) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
    };
    function halo(x,y,r,color) {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color); g.addColorStop(1,'transparent');
      circle(x,y,r,g);
    }
    for (const { point, flux } of surroundings.lamps) {
      const p = project(point);
      if (p) halo(...p, h * clamp(Math.sqrt(flux) / (20 + Math.hypot(...point)) * .45,.04,.65), '#ffad4e68');
    }
    const selected = project(vector(target));
    const boxes = selected ? [[selected[0], selected[1], 100]] : [];
    const tools = scope.parentElement;
    const toolsLeft = w - tools.offsetWidth - 16, toolsBottom = tools.offsetHeight + 20;
    ctx.font = '12px -apple-system, system-ui';
    function caption(x,y,text,color,priority = false) {
      const size = ctx.measureText(text).width;
      const left = x + size + 22 > w ? x - size - 13 : x + 13;
      if (x < 0 || x > w || y < 8 || y > h - 8) return;
      if (!priority && (left < 4 || left + size > w - 4 || y < 12 || y > Math.min(h - 40, horizon - 10) ||
          (y < toolsBottom && left + size > toolsLeft) ||
          boxes.some(([a,b,c]) => Math.abs(b-y)<22 && a < left+size+5 && a+c > left-5))) return;
      boxes.push([left,y,size]);
      ctx.fillStyle = color;
      ctx.fillText(text,left,y+4);
    }
    const matrix = Rotation_EQJ_HOR(new Date(position.timestamp), new Observer(site.latitudeDeg,site.longitudeDeg,site.elevationM)).rot;
    const labels = [];
    for (const [x,y,z,mag,color,name] of catalog) {
      const up = matrix[0][2]*x + matrix[1][2]*y + matrix[2][2]*z;
      if (up <= 0 || light >= 1) continue;
      const north = matrix[0][0]*x + matrix[1][0]*y + matrix[2][0]*z;
      const west = matrix[0][1]*x + matrix[1][1]*y + matrix[2][1]*z;
      const p = project([-west,north,up]);
      if (!p) continue;
      const tint = color < .2 ? '#c1dcff' : color > 1 ? '#ffd09a' : '#f6f5ea';
      const size = .67 + .031 * (6.6 - mag) ** 2;
      ctx.globalAlpha = (1-light) ** 2 * clamp((7.9-mag)*.22,.32,1);
      if (mag < 2) halo(...p, 10, tint+'66');
      circle(...p,size,tint);
      if (name && id !== name.toLowerCase() && light < .45) labels.push([...p,name,'#a5bad2']);
    }
    ctx.globalAlpha = 1;
    for (const planet of planets) {
      const chosen = planet === TARGETS[id];
      const body = chosen ? target : targetDirection({ ...position, planetOverride: undefined },planet);
      const p = project(vector(body));
      if (p && body.altitudeDeg > 0) {
        circle(...p,2.1,'#ffe0ab');
        if (!chosen) caption(...p,planet.name,'#ffe0ab');
      }
    }
    for (const body of [moon,sun]) {
      const p = project(vector(body));
      if (!p || body.altitudeDeg <= 0) continue;
      const lunar = body === moon;
      const radius = Math.max(6,view.focal * Math.tan(.25 * rad));
      halo(...p,Math.max(52,radius*2),lunar ? '#bbe2ff55' : '#ffda87cc');
      circle(...p,radius,lunar ? '#e5f4ff' : '#fff4bd');
      caption(...p,lunar ? 'Moon · ' + Math.round(position.moonIlluminatedFraction * 100) + '%' : 'Sun','#fff');
    }
    for (const label of labels) caption(...label);
    if (!field) {
      let prev;
      for (const [i,sample] of samples.entries()) {
        const p = sample.target.altitudeDeg > 0 && project(vector(sample.target));
        if (p && prev) {
          const active = best && i*10 > best.start && i*10 <= best.end;
          ctx.setLineDash(active ? [] : [4,5]);
          ctx.lineWidth = active ? 2 : 1;
          ctx.strokeStyle = active ? '#86ebc1' : '#ffda9dba';
          ctx.beginPath(); ctx.moveTo(...prev); ctx.lineTo(...p); ctx.stroke();
        }
        prev = p;
      }
      ctx.setLineDash([]);
    }
    ctx.lineWidth = 1;
    ctx.fillStyle = '#080e17';
    if (horizon < h) ctx.fillRect(0,horizon,w,h-horizon);
    drawBuildings(ctx,view,surroundings.buildings);
    if (selected && target.altitudeDeg > 0) {
      ctx.strokeStyle = '#ffdb99';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(...selected,11,0,2*Math.PI); ctx.stroke();
      if (!field) caption(selected[0]+5,selected[1],TARGETS[id].name.split(' · ')[0],'#ffe1ac',true);
    }
    if (field) {
      const entry = TARGETS[({ andromeda:'m31', orion:'m42', pleiades:'m45' })[id] ?? id];
      const axes = entry.axesArcmin;
      const radius = .39 * Math.min(w,h);
      const pa = positionAngles[entry.catalogueId];
      const measured = axes?.length === 2 && axes.every(v => Number.isFinite(v) && v > 0);
      if (measured && (Number.isFinite(pa) || axes[0] === axes[1])) {
        // Position angle runs east from celestial north. Rotate the tangent
        // into the same local camera basis as the catalogue stars.
        const a = entry.raHours*15*rad, d = entry.decDeg*rad, angle = (pa ?? 0)*rad;
        const north = [-Math.cos(a)*Math.sin(d),-Math.sin(a)*Math.sin(d),Math.cos(d)];
        const east = [-Math.sin(a),Math.cos(a),0];
        const axis = north.map((v,i) => v*Math.cos(angle)+east[i]*Math.sin(angle));
        const local = axis.map((_,j) => axis.reduce((sum,v,i) => sum + v*matrix[i][j],0));
        const [dx,dy] = view.rotate([-local[1],local[0],local[2]]);
        const [rx,ry] = axes.map(size => view.focal * Math.tan(size*rad/120));
        ctx.beginPath(); ctx.ellipse(w/2,h/2,rx,ry,Math.atan2(dy,dx),0,2*Math.PI);
        ctx.strokeStyle = '#b7dbf2cc'; ctx.setLineDash([5,4]); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.beginPath(); ctx.rect(0,0,w,h); ctx.arc(w/2,h/2,radius,0,Math.PI*2);
      ctx.fillStyle = '#020509f8'; ctx.fill('evenodd');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d7e5f4';
      ctx.fillText(measured ? 'Catalogue ' + axes.join('′ × ') + '′ · ' + (axes[0] > field*60 ? 'Wider than field' : 'Fits field') :
        'Approx. field · 50° apparent eyepiece',w/2,h-12);
    } else {
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      for (let i = -17; i <= 17; i++) {
        const a = Math.round(yaw/5)*5 + i*5;
        if (Math.abs(a-yaw) > 85) continue;
        const x = w/2 + view.focal * Math.tan((a-yaw)*rad);
        const major = a%45 === 0;
        ctx.fillStyle = major ? '#ffda9d' : '#d5e5fb70';
        ctx.fillRect(x,h-9,1,major ? 9 : 4);
        if (major) ctx.fillText(['N','NE','E','SE','S','SW','W','NW'][((a/45)%8+8)%8],x,h-17);
      }
    }
  }
  return next => {
    if (!loading) load();
    if (next.id !== state?.id || next.samples !== state?.samples) manual = null;
    state = { ...state, ...next };
    schedule();
  };
}
