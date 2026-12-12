export function effectiveDim(lamp, configurationDim) {
  return lamp.enabled === false ? 0 : configurationDim * (lamp.dim ?? 1);
}
