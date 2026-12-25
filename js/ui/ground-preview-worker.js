import { previewPerLumen } from './ground-preview.js?v=b58dcdef58a0';

let geometry;
self.onmessage = ({ data: { key, lamp, buildings, version, includeDots } }) => {
  if (buildings) geometry = buildings;
  let trace;
  try { trace = previewPerLumen(lamp, geometry, includeDots); }
  catch { trace = null; }
  const transfer = [];
  if (trace) {
    transfer.push(trace.reflectedCells.buffer, trace.multiBounceCells.buffer);
    for (const field of trace.wallExitance.values()) transfer.push(field.exitance.buffer);
  }
  self.postMessage({ key, version, trace }, transfer);
};
