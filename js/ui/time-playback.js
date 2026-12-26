import { icon } from './icons.js?v=c8aca36d0f94';

// Advance only in the planner's native sample interval. No interpolated
// values enter the photometry, geometry or exported scene.
export function initPlayback() {
  const button = document.getElementById('time-play');
  const range = document.getElementById('observing-time');
  const date = document.getElementById('observing-date');
  const atlas = document.getElementById('view-atlas');
  const panel = document.getElementById('observing-panel');
  const mobile = matchMedia('(max-width: 760px)');
  const speed = document.getElementById('time-rate');
  let timer;
  function show(playing) {
    button.innerHTML = icon(playing ? 'pause' : 'play');
    button.title = playing ? 'Pause timeline' : 'Play timeline';
    button.setAttribute('aria-label', button.title);
  }
  function stop() {
    clearTimeout(timer);
    timer = undefined;
    show(false);
    button.disabled = !date.validity.valid;
  }
  function advance() {
    if (+range.value >= +range.max) range.value = range.min;
    else range.stepUp();
    range.dispatchEvent(new Event('input', { bubbles: true }));
    if (+range.value >= +range.max) stop();
    else timer = setTimeout(advance, 1000 / Number(speed.value));
  }
  button.addEventListener('click', () => {
    if (timer !== undefined) return stop();
    show(true);
    advance();
  });
  for (const id of ['open-sky', 'expand-sky', 'spot-search']) document.getElementById(id).addEventListener('click', stop);
  range.addEventListener('pointerdown', stop);
  range.addEventListener('keydown', stop);
  date.addEventListener('input', stop);
  document.getElementById('study-import').addEventListener('change', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  const checkVisibility = () => {
    if (atlas.inert || (mobile.matches && panel.dataset.level !== '0')) stop();
  };
  const observer = new MutationObserver(checkVisibility);
  observer.observe(atlas, { attributes: true, attributeFilter: ['inert'] });
  observer.observe(panel, { attributes: true, attributeFilter: ['data-level'] });
  mobile.addEventListener('change', checkVisibility);
  stop();
}
