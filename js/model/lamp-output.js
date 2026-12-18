export function effectiveDim(lamp, configurationDim) {
  return lamp.enabled === false ? 0 : configurationDim * (lamp.dim ?? 1);
}

export function emittedLumens(lamp, configurationDim) {
  return lamp.wattage * lamp.efficacyLmW * effectiveDim(lamp, configurationDim);
}
