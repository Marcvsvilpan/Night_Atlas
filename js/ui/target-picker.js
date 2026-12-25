import { TARGETS } from '../model/observing-model.js?v=b58dcdef58a0';
import { planningPhotometry } from '../model/research-visual-limit.js?v=b58dcdef58a0';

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

export function initTargetPicker(panel, onChange) {
  const select = panel.querySelector('#observing-target');
  const menu = panel.querySelector('#object-menu');
  const body = menu.querySelector('.object-menu-body');
  for (const [id, target] of Object.entries(TARGETS)) select.append(new Option(target.name, id));
  select.value = 'polaris';
  select.hidden = true;
  body.querySelector('label').remove();
  const label = document.createElement('label');
  label.htmlFor = 'target-search';
  label.className = 'visually-hidden';
  label.textContent = 'Search catalogue';
  const input = document.createElement('input');
  input.id = 'target-search';
  input.className = 'search-input';
  input.type = 'search';
  input.autocomplete = 'off';
  input.placeholder = 'Search catalogue';
  input.setAttribute('aria-controls', 'target-search-results');
  const count = document.createElement('p');
  count.className = 'observer-caption';
  count.setAttribute('role', 'status');
  const results = document.createElement('div');
  results.id = 'target-search-results';
  results.className = 'target-search-results';
  const selected = document.createElement('p');
  selected.id = 'selected-object-magnitude';
  selected.className = 'observer-caption';
  menu.after(selected);
  body.append(label, input, count, results);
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
    count.classList.toggle('visually-hidden', matches.length > 0);
    count.textContent = matches.length ? matches.length + (matches.length === 1 ? ' object' : ' objects') : 'No matches';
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
  const fields = panel.querySelector('#planet-fields');
  const inputs = [...fields.querySelectorAll('input')];
  const reset = panel.querySelector('#planet-auto');
  const overrides = new Map();
  let active;
  function populate() {
    active = select.value;
    const values = overrides.get(active);
    for (const field of inputs) {
      field.value = values?.[field.name] ?? '';
      field.setCustomValidity('');
      field.removeAttribute('aria-invalid');
    }
    reset.hidden = !values;
  }
  for (const field of inputs) {
    field.addEventListener('input', () => {
      field.setCustomValidity(field.name === 'raHours' && field.valueAsNumber >= 24 ? 'Enter less than 24 hours.' : '');
      field.setAttribute('aria-invalid', String(!field.validity.valid));
      reset.hidden = false;
      if (!field.validity.valid) return;
      const values = { ...overrides.get(active) };
      if (field.value === '') delete values[field.name];
      else values[field.name] = field.valueAsNumber;
      if (Object.keys(values).length) overrides.set(active, values);
      else overrides.delete(active);
      reset.hidden = !overrides.has(active) && inputs.every(input => input.validity.valid);
      onChange();
    });
    field.addEventListener('change', () => field.reportValidity());
  }
  reset.addEventListener('click', () => {
    overrides.delete(active);
    populate();
    inputs[0].focus({ preventScroll: true });
    onChange();
  });
  return {
    override: () => overrides.get(select.value),
    restore(values) {
      overrides.clear();
      if (values) overrides.set(select.value, values);
      populate();
    },
    sync(timestamp, position) {
      const id = select.value;
      const planet = TARGETS[id].kind === 'planet';
      fields.hidden = !planet;
      selected.hidden = planet;
      if (active !== id) populate();
      if (!planet) {
        selected.textContent = targetMagnitudeLabel(id, timestamp);
        return;
      }
      const { magnitude } = planningPhotometry(id, TARGETS[id], timestamp);
      const defaults = { magnitude, raHours: position?.raHours, decDeg: position?.decDeg };
      for (const field of inputs) {
        const value = defaults[field.name];
        field.placeholder = Number.isFinite(value) ? value.toFixed(field.name === 'magnitude' ? 2 : 3) : 'Auto';
      }
    }
  };
}
