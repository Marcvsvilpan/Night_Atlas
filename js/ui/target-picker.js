import { TARGETS } from '../model/observing-model.js';
import { planningPhotometry } from '../model/research-visual-limit.js';

export function targetMagnitudeLabel(id, timestamp) {
  const { magnitude, source } = planningPhotometry(id, TARGETS[id], timestamp);
  if (!Number.isFinite(magnitude)) return TARGETS[id].kind === 'planet' ? 'Planet · varies with date' : 'Coordinates only';
  const precision = source === 'SEDS' || id === 'polaris' ? 1 : 2;
  return 'Mag ' + magnitude.toFixed(precision) + ' · ' + source;
}

const normalize = text => text.toLowerCase().replace(/messier\s*/g, 'm').replace(/\b(m|ngc|ic)\s*0*(\d+)/g, '$1$2').trim();

const searchIndex = Object.entries(TARGETS)
  .filter(([id]) => !['andromeda', 'orion', 'pleiades'].includes(id))
  .map(([id, target]) => ({ entry: [id, target], text: normalize(id + ' ' + target.name + ' ' + (target.catalogueId ?? '')) }));

export function searchTargets(query) {
  const normalized = normalize(query);
  return searchIndex.filter(row => row.text.includes(normalized)).map(row => row.entry)
    .sort(([a], [b]) => Number(b === normalized) - Number(a === normalized));
}

export function initTargetPicker(panel) {
  const select = panel.querySelector('#observing-target');
  const menu = panel.querySelector('#object-menu');
  const body = menu.querySelector('.object-menu-body');
  // Preserve every saved ID, including the original named aliases.
  for (const [id, target] of Object.entries(TARGETS)) select.append(new Option(target.name, id));
  select.value = 'polaris';
  select.hidden = true;
  body.querySelector('label').remove();
  const label = document.createElement('label');
  label.htmlFor = 'target-search';
  label.textContent = 'Search catalogue';
  const input = document.createElement('input');
  input.id = 'target-search';
  input.className = 'search-input';
  input.type = 'search';
  input.autocomplete = 'off';
  input.placeholder = 'M31, NGC 224, Andromeda…';
  input.setAttribute('aria-controls', 'target-search-results');
  const count = document.createElement('p');
  count.className = 'observer-caption';
  count.setAttribute('role', 'status');
  const results = document.createElement('div');
  results.id = 'target-search-results';
  results.className = 'target-search-results';
  const note = document.createElement('p');
  note.className = 'observer-caption';
  note.textContent = 'Lower magnitudes mean brighter objects. For galaxies and clusters, the light spreads over a larger area. ';
  const source = document.createElement('a');
  source.href = 'https://messier.lamost.org/seds/seds.org/messier/en/dataMag.html';
  source.textContent = 'SEDS magnitude table';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  note.append(source);
  const selected = document.createElement('p');
  selected.id = 'selected-object-magnitude';
  selected.className = 'observer-caption';
  menu.after(selected);
  body.append(label, input, count, results, note);
  function render() {
    const matches = searchTargets(input.value);
    results.replaceChildren(...matches.map(([id, target]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-item';
      button.dataset.target = id;
      const title = document.createElement('span'), magnitude = document.createElement('span');
      title.className = 'search-item-title';
      title.textContent = target.name;
      magnitude.className = 'search-item-sub';
      magnitude.textContent = targetMagnitudeLabel(id);
      button.append(title, magnitude);
      button.addEventListener('click', () => {
        select.value = id;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      return button;
    }));
    count.textContent = matches.length ? matches.length + (matches.length === 1 ? ' object' : ' objects') : 'No matching objects. Search by Messier number or common name.';
  }
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('button')?.focus(); }
    if (event.key === 'Enter') { event.preventDefault(); results.querySelector('button')?.click(); }
  });
  results.addEventListener('keydown', event => {
    const buttons = [...results.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); buttons[Math.min(index + 1, buttons.length - 1)]?.focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); (buttons[index - 1] ?? input).focus(); }
  });
  menu.addEventListener('toggle', () => {
    if (menu.open) { input.value = ''; render(); input.focus({ preventScroll: true }); }
  });
  return { sync(timestamp) { selected.textContent = targetMagnitudeLabel(select.value, timestamp); } };
}
