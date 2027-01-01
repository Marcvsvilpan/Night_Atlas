import { bestWindow } from '../model/observing-windows.js?v=95b15c103252';
import { initHorizon, skyline } from './horizon.js?v=95b15c103252';

const get = id => document.getElementById(id);
export function utcClock(minute) {
  const hour = (12 + Math.floor(minute / 60)) % 24;
  return String(hour).padStart(2,'0') + ':' + String(minute % 60).padStart(2,'0');
}

export function scanNight(scene, sites, done, fail) {
  const worker = new Worker(new URL('./night-worker.js?v=95b15c103252', import.meta.url), { type: 'module' });
  worker.onerror = () => { worker.terminate(); fail('Could not load the night planner.'); };
  worker.onmessage = ({ data }) => {
    worker.terminate();
    if (data.error) fail(data.error);
    else done(data.results);
  };
  worker.postMessage({ scene, sites });
  return worker;
}

function highlight(graph, best) {
  graph.querySelector('.best-band')?.remove();
  if (!best) return;
  const band = document.createElementNS(graph.namespaceURI, 'rect');
  for (const [key,value] of Object.entries({ class:'best-band', x:best.start/2, width:(best.end-best.start)/2,
    y:1, height:58, fill:'#78ffc055', stroke:'#87efbd', 'stroke-width':2, 'vector-effect':'non-scaling-stroke' })) {
    band.setAttribute(key, value);
  }
  graph.lastElementChild.before(band);
}

export function initNightPlan(context) {
  const horizon = initHorizon(get('horizon'), get('center-sky'), get('scope-sky'));
  const time = get('observing-time'), slider = get('night-time'), duration = get('night-duration');
  const chart = get('observing-timeline'), graph = get('night-graph'), jump = get('night-jump');
  let active, state, rows, best, error;
  function setTime(minute) {
    time.value = minute;
    time.dispatchEvent(new Event('input',{ bubbles:true }));
  }
  slider.oninput = () => setTime(slider.value);
  jump.onclick = () => { if (best) setTime(best.peak.minute); };
  duration.onchange = rank;

  function rank() {
    best = rows && bestWindow(rows, Number(duration.value));
    jump.disabled = !best;
    get('night-plan').classList.toggle('has-window', !!best);
    const title = get('night-title'), detail = get('night-detail');
    title.textContent = rows ? 'No matching window' : 'Finding a window…';
    detail.textContent = '';
    if (error) {
      title.textContent = 'Window unavailable';
      detail.textContent = error;
    } else if (best) {
      const { peak } = best;
      title.textContent = (state.surroundings.inside ? 'Sky only · ' : 'Best window · ') + utcClock(best.start) + '–' + utcClock(best.end) + ' UTC';
      detail.textContent = 'Best sample ' + utcClock(peak.minute) + ' · Alt ' + peak.altitudeDeg.toFixed(1) + '° · ' +
        (peak.moonUp ? 'Moon ' + Math.round(peak.moonSeparationDeg) + '° away' : 'Moon down');
    } else if (rows) {
      const night = rows.filter(r => r.reason !== 'Outside astronomical night');
      const reasons = [...new Set(night.map(r => r.reason))];
      detail.textContent = !night.length ? 'No astronomical night in this interval.' :
        night.some(r => !r.reason) ? 'No uninterrupted stretch. Try a shorter window or another date.' :
        reasons.slice(0,2).join(' · ');
    }
    for (const plot of [graph, chart]) highlight(plot, best);
    render();
  }

  function render() {
    const { position, surroundings, site } = state;
    const row = rows?.[site.minute / 10];
    const sky = row?.reason ?? (row ? 'Sky ≈ ' + row.skyMag.toFixed(2) + ' mag/arcsec²' : '');
    get('night-current').textContent = [position.target.altitudeDeg <= 0 ? 'Below horizon' : sky, surroundings.scope].filter(Boolean).join(' · ');
    slider.value = site.minute;
    slider.parentElement.style.setProperty('--cursor', (site.minute/14.4) + '%');
    slider.setAttribute('aria-valuetext',time.getAttribute('aria-valuetext'));
    for (const x of ['x1','x2']) graph.lastElementChild.setAttribute(x, site.minute/2);
    if (get('sky-field').dataset.mode === 'horizon') horizon({ ...state, best });
  }

  return {
    close() {
      active?.terminate();
      active = null;
      state = null;
    },
    update(position, id, samples) {
      const { scene, tiles, site } = context();
      if (state?.samples === samples && state.tiles === tiles) {
        Object.assign(state, { position, site });
        render();
        return;
      }
      active?.terminate();
      const surroundings = skyline(scene,site,tiles);
      state = { position, id, site, samples, surroundings, tiles };
      rows = best = error = null;
      get('night-assumptions').textContent = surroundings.scope + '. ' +
        (scene.fixtures.length ? 'Only configured lamps are included.' : 'No lamps configured. Local lamp light is set to zero.') +
        (site.regionalBackground ? ' Includes imported regional background.' : ' No regional light pollution included.');
      highlight(chart,null);
      graph.replaceChildren(...Array.from(chart.children, node => node.cloneNode(true)));
      graph.querySelector('pattern').id = 'night-hatch';
      for (const band of graph.querySelectorAll('[fill="url(#moonless-hatch)"]')) band.setAttribute('fill','url(#night-hatch)');
      rank();
      const request = state;
      const fail = message => {
        if (state !== request) return;
        error = message;
        rank();
      };
      try {
        active = scanNight(scene,[{ site, samples, mapped: surroundings.mapped }], ([result]) => {
          if (state !== request) return;
          rows = result;
          rank();
        }, fail);
      } catch (problem) { fail(problem.message); }
    }
  };
}
