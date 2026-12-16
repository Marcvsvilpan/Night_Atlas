export const defaultTelescope = { apertureMm: 100, focalLengthMm: 1000, eyepieceFocalLengthMm: 25 };
export const telescopeFields = {
  apertureMm: { label: 'Aperture (mm)', min: 1, max: 2000 },
  focalLengthMm: { label: 'Telescope focal length (mm)', min: 1, max: 50000 },
  eyepieceFocalLengthMm: { label: 'Eyepiece focal length (mm)', min: 0.1, max: 200 }
};
export function validateTelescope(telescope) {
  for (const [key, field] of Object.entries(telescopeFields)) {
    if (!Number.isFinite(telescope?.[key]) || telescope[key] < field.min || telescope[key] > field.max) {
      throw new Error(field.label + ' must be between ' + field.min + ' and ' + field.max + '.');
    }
  }
  return telescope;
}
// Geometrical optics only; these values do not imply a detection threshold.
export function telescopeOptics(telescope) {
  validateTelescope(telescope);
  const magnification = telescope.focalLengthMm / telescope.eyepieceFocalLengthMm;
  return { magnification, exitPupilMm: telescope.apertureMm / magnification,
    focalRatio: telescope.focalLengthMm / telescope.apertureMm };
}
