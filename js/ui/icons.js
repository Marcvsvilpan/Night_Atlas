// One stroke weight for map controls. Accessible names live on the buttons.
const paths = {
  search: '<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  moon: '<path fill="currentColor" stroke="none" d="M21.8 14.8A10.2 10.2 0 0 1 9.2 2.2a10.2 10.2 0 1 0 12.6 12.6ZM16 1l1.35 4.65L22 7l-4.65 1.35L16 13l-1.35-4.65L10 7l4.65-1.35Z"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  locate: '<path d="m3 11 18-8-8 18-2-8Z"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  tools: '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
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
