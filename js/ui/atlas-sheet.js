import { createSpring } from './spring.js';

// Desktop visibility and focus are owned by the inspector.
export function initAtlasSheet(sheet, dismiss) {
  const handle = sheet.querySelector('.sheet-handle');
  const mobile = matchMedia('(max-width: 760px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const spring = createSpring(value => { sheet.style.translate = '0 ' + value + 'px'; });
  let drag;
  let suppressClick = false;

  function release() {
    const pointerId = drag?.pointerId;
    drag = undefined;
    sheet.classList.remove('sheet-dragging');
    if (pointerId !== undefined && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  }
  function reset() {
    release();
    if (reducedMotion.matches || !mobile.matches) spring.set(0);
    else spring.to(0);
  }
  handle.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (!mobile.matches || reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
    drag = {
      pointerId: event.pointerId, startY: event.clientY, startOffset: spring.pause(),
      height: sheet.offsetHeight, samples: [{ y: event.clientY, time: event.timeStamp }]
    };
    handle.setPointerCapture(event.pointerId);
    sheet.classList.add('sheet-dragging');
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.pointerId !== event.pointerId) return;
    const delta = event.clientY - drag.startY;
    if (Math.abs(delta) >= 8) suppressClick = true;
    const offset = drag.startOffset + delta;
    // Track downward movement exactly; soften the upper boundary.
    spring.set(offset >= 0 ? offset : offset / (1 + Math.abs(offset) / 48));
    drag.samples.push({ y: event.clientY, time: event.timeStamp });
    drag.samples = drag.samples.filter(sample => event.timeStamp - sample.time <= 100);
  });
  function finish(event) {
    if (drag?.pointerId !== event.pointerId) return;
    const first = drag.samples[0];
    const last = drag.samples.at(-1);
    const elapsed = last.time - first.time;
    const velocity = event.type === 'pointerup' && event.timeStamp - last.time < 100 && elapsed > 0
      ? (last.y - first.y) / elapsed * 1000 : 0;
    const shouldDismiss = event.type === 'pointerup' && suppressClick &&
      spring.value + velocity * 0.18 > Math.min(drag.height * 0.3, 96);
    release();
    spring.to(shouldDismiss ? Math.max(0, spring.value) + 32 : 0, velocity);
    if (shouldDismiss) dismiss();
  }
  handle.addEventListener('pointerup', finish);
  handle.addEventListener('pointercancel', finish);
  handle.addEventListener('lostpointercapture', finish);
  handle.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) dismiss();
    suppressClick = false;
  });
  mobile.addEventListener('change', reset);
  reducedMotion.addEventListener('change', reset);
  return reset;
}
