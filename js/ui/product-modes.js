import { initAtlasSheet } from './atlas-sheet.js';

export function initProductModes(observing, closeLamp) {
  const get = id => document.getElementById(id);
  const panel = get('observing-panel');
  const body = get('observer-body');
  const lamp = get('lamp-inspector');
  const sheet = initAtlasSheet(panel, level => {
    if (!level) {
      observing.cancelPlacement();
      if (!lamp.hidden) closeLamp();
      body.scrollTop = 0;
      get('site-step').open = false;
      get('object-menu').open = false;
    }
    const showSite = matchMedia('(max-width:760px) and (min-height:521px)').matches;
    for (const child of body.children) child.inert = !level && !(showSite && child.id === 'site-step');
  });
  get('search-input').addEventListener('focus', () => {
    if (!lamp.hidden) closeLamp();
    if (sheet.level < 2) sheet.set(2);
  });
  get('site-step').addEventListener('toggle', event => {
    if (event.target.open && sheet.level !== 2) sheet.set(2);
  });
  get('object-menu').addEventListener('toggle', event => {
    if (event.target.open) sheet.set(2);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !get('map-instruction').hidden ||
        get('view-atlas').inert || document.querySelector('dialog[open]') || !lamp.hidden) return;
    if (sheet.level) {
      event.preventDefault();
      sheet.set(0);
      get('sky-panel-toggle').focus({ preventScroll: true });
    }
  });
  return {
    sheet,
    openSite() {
      if (!lamp.hidden) closeLamp();
      sheet.set(2);
      body.scrollTop = 0;
    }
  };
}
