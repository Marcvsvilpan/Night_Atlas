// Desktop visibility and focus are owned by the inspector.
export function initAtlasSheet(sheet, dismiss) {
  const handle = sheet.querySelector('.sheet-handle');
  const mobile = matchMedia('(max-width: 760px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let drag;
  let suppressClick = false;

  function reset() {
    const pointerId = drag?.pointerId;
    drag = undefined;
    sheet.classList.remove('sheet-dragging');
    sheet.style.removeProperty('--sheet-drag');
    if (pointerId !== undefined && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  }

  handle.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (!mobile.matches || reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
    drag = { pointerId: event.pointerId, startY: event.clientY, height: sheet.offsetHeight, offset: 0 };
    handle.setPointerCapture(event.pointerId);
    sheet.classList.add('sheet-dragging');
  });

  handle.addEventListener('pointermove', event => {
    if (drag?.pointerId !== event.pointerId) return;
    const delta = event.clientY - drag.startY;
    if (Math.abs(delta) >= 8) suppressClick = true;
    drag.offset = Math.max(0, delta);
    sheet.style.setProperty('--sheet-drag', drag.offset + 'px');
  });

  function finish(event) {
    if (drag?.pointerId !== event.pointerId) return;
    const { offset, height } = drag;
    reset();
    if (event.type === 'pointerup' && offset > Math.min(height * 0.3, 96)) {
      sheet.style.setProperty('--sheet-drag', (offset + 24) + 'px');
      dismiss();
    }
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
