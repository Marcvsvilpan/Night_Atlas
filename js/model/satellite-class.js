// Class intervals from Vilpan's Moscow report. The printed ranges overlap at 15.
export const satelliteClasses = [
  { label: 'Low (Низкий)', range: '<5', color: [52, 145, 121, 185] },
  { label: 'Medium (Средний)', range: '5–<15', color: [232, 190, 75, 185] },
  { label: 'High (Высокий)', range: '15–50', color: [229, 117, 54, 185] },
  { label: 'Extreme (Экстремальный)', range: '>50', color: [164, 54, 102, 185] }
];
export const missingClass = { label: 'No valid radiance', color: [127, 127, 127, 180] };
export function satelliteClass(properties) {
  if (properties?.sensor !== 'VIIRS DNB' || properties.units !== 'nW cm⁻² sr⁻¹') return null;
  const { radiance, valid } = properties;
  if (valid !== true || !Number.isFinite(radiance) || radiance < 0) return missingClass;
  return satelliteClasses[radiance < 5 ? 0 : radiance < 15 ? 1 : radiance <= 50 ? 2 : 3];
}
