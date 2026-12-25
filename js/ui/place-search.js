import { CITY_PRESETS } from './presets.js?v=b58dcdef58a0';
import { mapCenter } from '../model/atlas-utils.js?v=b58dcdef58a0';

function coordinate(value) {
  if (typeof value === 'number' || (typeof value === 'string' && value.trim())) return Number(value);
  return NaN;
}

export function parsePlaces(rows) {
  if (!Array.isArray(rows)) throw new Error('Invalid place response');
  return rows
    .filter(row => typeof row?.display_name === 'string' && row.display_name.trim())
    .map(row => {
      const [name, ...region] = row.display_name.split(',');
      return { name, region: region.join(',').trim(), lon: coordinate(row.lon), lat: coordinate(row.lat) };
    })
    .filter(row => Math.abs(row.lon) <= 180 && Math.abs(row.lat) <= 90)
    .slice(0, 5);
}

export function initPlaceSearch({ initialCity, planner, onSelect, showToast }) {
  const mapName = document.getElementById('map-place-name');
  mapName.textContent = initialCity.name;
  document.querySelector('.site-search').hidden = false;
  const presetSelect = document.getElementById("city-preset-select");
  for (const [label, presets] of [
    ["Starting location", [CITY_PRESETS.mit]],
    ["Study locations · Moscow", Object.values(CITY_PRESETS).filter(preset => preset.id !== "mit")]
  ]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const preset of presets) group.append(new Option(preset.name, preset.id));
    presetSelect.append(group);
  }
  presetSelect.value = initialCity.id;

  const searchInput = document.getElementById('search-input');
  searchInput.setAttribute('aria-keyshortcuts', 'Meta+K Control+K');
  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) ||
        document.getElementById('view-atlas').inert || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    planner.openSite();
    searchInput.focus({ preventScroll: true });
    searchInput.select();
  });
  const dropdown = document.getElementById('search-dropdown');
  const searchStatus = document.getElementById('place-search-status');

  let pending;
  function cancelPlaceSearch() {
    pending?.abort();
    pending = null;
  }

  function closeSearch() {
    cancelPlaceSearch();
    dropdown.classList.remove('open');
    searchInput.setAttribute('aria-expanded', 'false');
    searchStatus.textContent = '';
  }

  function selectSite(city, focusToggle = true) {
    closeSearch();
    dropdown.replaceChildren();
    searchInput.value = '';
    presetSelect.value = city.id;
    mapName.textContent = city.name;
    document.getElementById('site-step').open = false;
    document.getElementById('observer-body').scrollTop = 0;
    if (focusToggle) document.getElementById('sky-panel-toggle').focus({ preventScroll: true });
    if (planner.sheet.mobile) planner.sheet.set(0);
    onSelect(structuredClone(city));
    searchStatus.textContent = 'Observer moved to ' + city.name + '.';
  }

  presetSelect.addEventListener('change', () => {
    const site = CITY_PRESETS[presetSelect.value];
    if (site) selectSite(site, false);
  });

  function addOption(label, action) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'search-item';
    row.textContent = label;
    row.addEventListener('click', action);
    dropdown.append(row);
    return row;
  }

  function message(text) {
    searchStatus.textContent = text;
    const row = document.createElement('div');
    row.className = 'search-item';
    row.textContent = text;
    dropdown.replaceChildren(row);
  }

  function addPlace({ name, region, lon, lat }) {
    const row = addOption('', () => selectSite({
      id: 'custom', name, country: 'International', center: mapCenter(lon, lat),
      zoom: 13.8, pitch: 40, bearing: 0
    }));
    for (const [part, text] of [['title', name], ['sub', region]]) {
      const span = document.createElement('span');
      span.className = 'search-item-' + part;
      span.textContent = text;
      row.append(span);
    }
  }

  // Only an explicit submission contacts Nominatim. Discard superseded replies.
  async function searchOnline(query) {
    searchInput.focus({ preventScroll: true });
    cancelPlaceSearch();
    message('Searching…');
    const request = new AbortController();
    pending = request;
    const timeout = setTimeout(() => request.abort(), 6000);
    try {
      if (navigator.onLine === false) throw new Error('Offline');
      const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=5&q=' + encodeURIComponent(query);
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error('Place search failed');
      const places = parsePlaces(await response.json());
      if (pending !== request) return;
      if (!places.length) return message('No matching locations. Search for another city.');
      dropdown.replaceChildren();
      places.forEach(addPlace);
      searchStatus.textContent = places.length + ' places found.';
    } catch {
      if (pending !== request) return;
      closeSearch();
      searchStatus.textContent = 'Search unavailable';
      showToast(searchStatus.textContent);
    } finally {
      clearTimeout(timeout);
      if (pending === request) pending = null;
    }
  }

  function suggestSites() {
    cancelPlaceSearch();
    const query = searchInput.value.trim();
    const matches = Object.values(CITY_PRESETS).filter(site =>
      site.name.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
    dropdown.replaceChildren();
    if (query.length >= 2) addOption('Search for “' + query + '”', () => searchOnline(query));
    for (const site of matches) addOption(site.name, () => selectSite(site));
    const open = !!dropdown.childElementCount;
    dropdown.classList.toggle('open', open);
    searchInput.setAttribute('aria-expanded', String(open));
    searchStatus.textContent = matches.length ? matches.length + ' matching presets.' : '';
  }

  for (const type of ['pointerdown', 'focusin']) {
    document.addEventListener(type, event => {
      if (!event.target.closest('.search-wrap') && dropdown.classList.contains('open')) closeSearch();
    });
  }
  searchInput.addEventListener('focus', event => {
    if (!dropdown.contains(event.relatedTarget)) suggestSites();
  });
  searchInput.addEventListener('input', suggestSites);
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && dropdown.classList.contains('open')) {
      event.preventDefault();
      dropdown.querySelector('button')?.click();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!dropdown.classList.contains('open')) suggestSites();
      dropdown.querySelector('button')?.focus();
    }
  });
  document.querySelector('.search-wrap').addEventListener('keydown', event => {
    if (event.key === 'Escape' && (dropdown.classList.contains('open') || searchStatus.textContent === 'Searching…')) {
      event.preventDefault();
      event.stopPropagation();
      searchInput.focus();
      closeSearch();
    }
    if (event.target === searchInput) return;
    const buttons = [...dropdown.querySelectorAll('button')];
    const index = buttons.indexOf(event.target);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      (event.key === 'ArrowDown' ? buttons[Math.min(index + 1, buttons.length - 1)] : buttons[index - 1] ?? searchInput)?.focus();
    }
  });
  return cancelPlaceSearch;
}
