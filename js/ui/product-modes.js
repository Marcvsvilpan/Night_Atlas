export function initProductModes(observing) {
  const sky = document.getElementById('observing-panel');
  const toggle = document.getElementById('sky-panel-toggle');
  const atlasButton = document.querySelector('[data-workspace="atlas"]');
  const close = document.getElementById('observer-collapse');
  const tools = document.getElementById('atlas-tools-panel');
  document.querySelector('.atlas-header-controls').append(tools);
  function showSky(open, returnFocus = false) {
    sky.hidden = !open;
    sky.inert = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) observing.cancelPlacement();
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => {
    const open = sky.hidden;
    atlasButton.click();
    showSky(open);
    if (open) {
      document.getElementById('observer-body').hidden = false;
      close.focus();
    }
  });
  close.addEventListener('click', () => showSky(false, true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !sky.hidden && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      showSky(false, true);
    }
  });
  document.querySelectorAll('[data-workspace]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.workspace !== 'atlas') showSky(false);
  }));
  showSky(true);
  return () => { atlasButton.click(); showSky(true); };
}
