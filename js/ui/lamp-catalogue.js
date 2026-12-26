import { intensity } from '../../data/catalogues/lamp-intensity.js?v=c8aca36d0f94';

export function catalogueLux(radiusM, gapM) {
  if (![radiusM, gapM].every(Number.isFinite) || radiusM < 0 || gapM <= 0) return null;
  const angle = (Math.atan2(radiusM, gapM) * 180) / Math.PI;
  if (angle < intensity[0][0] || angle > intensity.at(-1)[0]) return null;
  const index = Math.max(
    1,
    intensity.findIndex((row) => row[0] >= angle)
  );
  const a = intensity[index - 1],
    b = intensity[index];
  const t = (angle - a[0]) / (b[0] - a[0]);
  const scale = gapM / Math.hypot(radiusM, gapM) ** 3;
  const at = (i) => (a[i] + t * (b[i] - a[i])) * scale;
  return { low: at(1), median: at(2), high: at(3) };
}

export function singleLampComparison(scene, site, contribution) {
  if (!site || !contribution || scene.dim !== 1) return null;
  const f = scene.fixtures.find((item) => item.id === contribution.id);
  if (!f || f.directReference || f.enabled === false || (f.dim ?? 1) !== 1) return null;
  const gap = (f.z_ground ?? 0) + f.heightM - (site.z_ground ?? 0) - (site.h_observer ?? 0);
  return catalogueLux(contribution.horizontalDistanceM, gap);
}
