import { Body, Observer, Equator, Horizon, Illumination } from '../vendor/astronomy-engine.js?v=b58dcdef58a0';

export function instant(value) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new Error('Timestamp requires ISO date, seconds and explicit Z or UTC offset');
  const [, y, m, d, h, min, s, offset] = match;
  const days = new Date(Date.UTC(+y, +m, 0)).getUTCDate();
  if (+y < 1900 || +y > 2100 || +m < 1 || +m > 12 || +d < 1 || +d > days || +h > 23 || +min > 59 || +s > 59 ||
      (offset !== 'Z' && (+offset.slice(1, 3) > 14 || +offset.slice(4) > 59 || (+offset.slice(1, 3) === 14 && +offset.slice(4) !== 0)))) {
    throw new Error('Invalid calendar date, offset or supported year (1900–2100)');
  }
  return new Date(value);
}
function bounded(value, name, lo, hi) {
  if (!Number.isFinite(value) || value < lo || value > hi) throw new Error('Invalid ' + name);
  return value;
}
export function screenObservation(input) {
  const date = instant(input.timestamp);
  const latitudeDeg = bounded(input.latitudeDeg, 'latitudeDeg', -90, 90);
  const longitudeDeg = bounded(input.longitudeDeg, 'longitudeDeg', -180, 180);
  const elevationM = bounded(input.elevationM ?? 0, 'elevationM', -500, 9000);
  const observer = new Observer(latitudeDeg, longitudeDeg, elevationM);
  const position = body => {
    const eq = Equator(body, date, observer, true, true);
    const hz = Horizon(date, observer, eq.ra, eq.dec, null);
    return { altitudeDeg: hz.altitude, azimuthDeg: hz.azimuth };
  };
  const sun = position(Body.Sun), moon = position(Body.Moon);
  const pass = sun.altitudeDeg < -18.25 && moon.altitudeDeg < -1;
  const fail = sun.altitudeDeg > -17.75 || moon.altitudeDeg > 0;
  return { ...input, timestampUtc: date.toISOString(), latitudeDeg, longitudeDeg, elevationM,
    sun, moon, moonIlluminatedFraction: Illumination(Body.Moon, date).phase_fraction,
    geometryStatus: fail ? 'fails-geometry' : pass ? 'passes-geometry' : 'boundary-review',
    fieldEligibility: 'requires-controls-review' };
}
export function screenObservations(data) {
  if (!['synthetic', 'field'].includes(data.dataKind) || !Array.isArray(data.records) || !data.records.length) throw new Error('Declare dataKind and nonempty records');
  const ids = new Set();
  const records = data.records.map(row => {
    if (typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id)) throw new Error('Unique nonempty observation IDs required');
    ids.add(row.id);
    return screenObservation(row);
  });
  return { type: 'night-atlas-observation-astronomy', version: 1, dataKind: data.dataKind, records,
    method: 'Astronomy Engine 2.1.19; topocentric equator of date; geometric center altitude; azimuth clockwise from true north; no refraction',
    rule: 'Sun below -18.25 deg and Moon below -1 deg pass geometry. Sun above -17.75 or Moon above 0 fails; intervening values require review. Margins are protocol choices, not precision bounds.',
    empiricalValidationClaim: false,
    limitation: 'Instantaneous geometry only. No terrain, clouds, aerosol or calibration assessment. Elevation defaults to sea level. Sample every actual exposure; a passing instant does not qualify an entire session.' };
}
