import { defaultTelescope, telescopeFields, telescopeOptics } from '../model/telescope.js';

export function initTelescopeCalculator(container, onChange) {
  let telescope = { ...defaultTelescope };
  const section = document.createElement('details');
  section.id = 'telescope-parameters';
  section.innerHTML = '<summary>Telescope parameters</summary><div class="observer-fields telescope-fields"></div><p id="telescope-error" role="status"></p><dl class="telescope-results" aria-live="polite"></dl><p class="observer-caption">Select Telescope as the observing instrument to apply these parameters to the hypothetical stellar visibility estimate.</p>';
  const fields = section.querySelector('.telescope-fields');
  const results = section.querySelector('.telescope-results');
  const error = section.querySelector('#telescope-error');
  const inputs = {};
  for (const [key, field] of Object.entries(telescopeFields)) {
    const label = document.createElement('label');
    label.textContent = field.label;
    const input = document.createElement('input');
    input.id = 'telescope-' + key;
    input.type = 'number';
    input.min = field.min;
    input.max = field.max;
    input.step = 'any';
    input.required = true;
    input.value = telescope[key];
    input.setAttribute('aria-describedby', 'telescope-error');
    label.append(input);
    fields.append(label);
    inputs[key] = input;
    input.addEventListener('input', () => {
      if (render()) onChange();
    });
  }
  function render() {
    const candidate = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.valueAsNumber]));
    for (const input of Object.values(inputs)) input.setAttribute('aria-invalid', String(!input.validity.valid));
    try {
      const optics = telescopeOptics(candidate);
      telescope = candidate;
      error.textContent = '';
      results.replaceChildren();
      for (const [label, value] of [
        ['Magnification', Number(optics.magnification.toFixed(2)) + '×'],
        ['Exit pupil', Number(optics.exitPupilMm.toFixed(2)) + ' mm'],
        ['Focal ratio', 'f/' + Number(optics.focalRatio.toFixed(2))]
      ]) {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        detail.textContent = value;
        row.append(term, detail);
        results.append(row);
      }
      return true;
    } catch (problem) {
      results.replaceChildren();
      error.textContent = problem.message + ' The most recent valid parameters remain in effect.';
      return false;
    }
  }
  container.append(section);
  render();
  return {
    snapshot: () => ({ ...telescope }),
    restore(saved) {
      const values = saved ?? defaultTelescope;
      for (const [key, input] of Object.entries(inputs)) input.value = values[key];
      render();
    }
  };
}
