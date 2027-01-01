import { NO_LAMPS_REASON } from './observing-model.js?v=95b15c103252';
import { plannerResults } from './installation.js?v=95b15c103252';
import { stellarLimit } from './research-visual-limit.js?v=95b15c103252';
import { mappedSightlineBlocked } from './dark-spots.js?v=95b15c103252';
import { directionEnu } from './scene-geometry.js?v=95b15c103252';

// Equal weight for each ten-minute sample, including both endpoints.
// Never bridge a missing or blocked sample. Earlier starts break exact ties.
export function bestWindow(rows, duration) {
  if (!Number.isInteger(duration) || duration <= 0 || duration % 10) throw new RangeError('Use ten-minute intervals.');
  let best = null;
  const steps = duration / 10;
  for (let i = 0; i + steps < rows.length; i++) {
    const span = rows.slice(i, i + steps + 1);
    if (!span.every((row, j) => Number.isFinite(row?.loss) && row.minute === span[0].minute + j * 10)) continue;
    const loss = span.reduce((sum, row) => sum + row.loss, 0) / span.length;
    if (best && best.loss <= loss) continue;
    const peak = span.reduce((a,b) => a.loss <= b.loss ? a : b);
    best = { start: span[0].minute, end: span.at(-1).minute, loss, peak };
  }
  return best;
}

export function evaluateNight(scene, site, samples, mapped = []) {
  return samples.map((geometry, i) => {
    const { target, sun, moon } = geometry;
    const { altitudeDeg, azimuthDeg, moonSeparationDeg } = target;
    const minute = i * 10;
    const skip = reason => ({ minute, reason });
    if (sun.altitudeDeg > -18) return skip('Outside astronomical night');
    if (altitudeDeg < 10) return skip('Target below 10°');
    if (moon.altitudeDeg >= 0 && moonSeparationDeg < 10) return skip('Within 10° of Moon');
    const direction = directionEnu(azimuthDeg, altitudeDeg);
    if (mapped.some(b => mappedSightlineBlocked(b, [0,0,0], direction))) {
      return skip('Mapped building in sightline');
    }
    const lampResult = plannerResults(scene, site, target, site.opticalDepth);
    if (lampResult.obstruction?.status !== 'unobstructed') return skip(lampResult.obstruction?.reason || 'Saved building in sightline');
    // No fixtures means zero *configured* lamp light. Never replace a failed calculation with zero.
    if (!scene.fixtures.length && lampResult.reason === NO_LAMPS_REASON) lampResult.skyWm2sr = 0;
    if (!Number.isFinite(lampResult.skyWm2sr)) return skip(lampResult.reason || 'Lamp estimate unavailable');
    const limit = stellarLimit({ geometry, observing: site, lampResult }, false);
    if (!limit.budget) return skip(limit.reason);
    const { skyLossMag, airLossMag } = limit.budget;
    return { minute, altitudeDeg, moonSeparationDeg, moonUp: moon.altitudeDeg >= 0,
      skyMag: limit.modeledSkyMagArcsec2, lampWm2sr: lampResult.skyWm2sr,
      loss: skyLossMag + airLossMag };
  });
}
