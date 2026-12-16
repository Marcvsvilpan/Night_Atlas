// Preserve the offset between the pointer and the projected base of the lamp.
// Small movement before a drag starts counts as a tap.
export function lampDragPosition(start, origin, pointer, dragging) {
  const dx = pointer.x - start.x, dy = pointer.y - start.y;
  if (!dragging && Math.hypot(dx, dy) < 5) return null;
  return [origin.x + dx, origin.y + dy];
}
