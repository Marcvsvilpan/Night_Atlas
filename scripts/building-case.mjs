export const fixture = Object.freeze({
  lon: 0, lat: 0, heightM: 10, wattage: 120, efficacyLmW: 130, cct: 4000, ufr: 0.14
});
export const metersPerDegree = 111320;
export const wallRingM = [[5, -200], [6, -200], [6, 200], [5, 200], [5, -200]];
export const wallHeightM = 30;

export function syntheticWall(heightM = wallHeightM) {
  return [{ heightM, ring: wallRingM.map(([x, y]) => [x / metersPerDegree, y / metersPerDegree]) }];
}
