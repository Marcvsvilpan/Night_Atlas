const paths = {
  atlas: '<path stroke-width="1.55" d="M12.5 2.4A9.65 9.65 0 1 0 21.6 15a8.2 8.2 0 0 1-9.1-12.6Z"/><path fill="currentColor" stroke="none" d="m18 1.5 1.12 3.88L23 6.5l-3.88 1.12L18 11.5l-1.12-3.88L13 6.5l3.88-1.12Z"/>',
  play: '<path fill="currentColor" stroke="none" d="M6.5 5.2q0-2.6 2.3-1.3l11 6.8q2 1.3 0 2.6l-11 6.8q-2.3 1.3-2.3-1.3Z"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 0C13.8 9.9 14.1 10.2 24 12 14.1 13.8 13.8 14.1 12 24 10.2 14.1 9.9 13.8 0 12 9.9 10.2 10.2 9.9 12 0Z"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  stars: '<path d="M10 3c1 6 2 7 8 8-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-8ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5"/>',
  folder: '<path d="M2 7V6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 9h20"/>',
  book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
  leaf: '<path d="M5 19C-1 5 13 7 21 3c0 10-2 20-16 16ZM3 21l12-12"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  search: '<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  moon: '<path fill="currentColor" stroke="none" d="M21.8 14.8A10.2 10.2 0 0 1 9.2 2.2a10.2 10.2 0 1 0 12.6 12.6ZM16 1l1.35 4.65L22 7l-4.65 1.35L16 13l-1.35-4.65L10 7l4.65-1.35Z"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  locate: '<path d="m3 11 18-8-8 18-2-8Z"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  tilt: '<path d="m3 17 4-9h10l4 9H3ZM12 8v9M5 12h14"/><path d="M7 4h10"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  compass: '<circle cx="12" cy="12" r="10.5" stroke-width="1" stroke-opacity=".4"/><path fill="#ff6865" stroke="none" d="M12 3 8 12h8Z"/><path fill="currentColor" stroke="none" d="M12 21 8 12h8Z"/>'
};
export function icon(name) {
  return `<svg aria-hidden="true" class="glyph glyph-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

// A shared schematic coast makes the three map palettes easy to compare.
export function basemapSwatch(mode) {
  const [land, park, river, street, road] = {
    dark: ['#30353a','#1a3932','#102633','#666970','#d3ac75'],
    streets: ['#e5e1d7','#98c99d','#77b6da','#fff','#edb065'],
    satellite: ['#606952','#364f35','#1a3f51','#858171','#b4ab96']
  }[mode];
  return `<svg viewBox="0 0 84 54" aria-hidden="true">
    <path fill="${land}" d="M0 0h84v54H0z"/>
    <path fill="${park}" d="M0 0h27L14 17 0 11ZM67 9l17 7v24l-28-9Z"/>
    <g fill="none" stroke="${street}" stroke-width="2">
      <path d="M12-6 0 16m35-29L9 39M47-6 26 35M63-10 34 48M73-3 42 57M83 3 55 59M0 9l84 39M8-7l76 35M0 23l70 32"/>
    </g>
    <path fill="${river}" d="M0 41C30 17 44 43 84 5v18C57 48 32 28 0 60Z"/>
    <path fill="none" stroke="${road}" stroke-width="3" d="M-5 36C25 12 41 38 86-4M25-5l34 64"/>
  </svg>`;
}
