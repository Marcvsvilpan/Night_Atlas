export function utm(code) {
  if (!/^EPSG:32[67](?:0[1-9]|[1-5][0-9]|60)$/.test(code)) {
    throw new Error('Use a WGS 84 UTM CRS (EPSG:32601–32660 or EPSG:32701–32760).');
  }
  return code;
}

export function utmPoint(point) {
  if (!Array.isArray(point) || point.length !== 2 ||
      !Number.isFinite(point[0]) || point[0] < 100000 || point[0] > 900000 ||
      !Number.isFinite(point[1]) || point[1] < 0 || point[1] > 10000000) {
    throw new Error('Expected [easting, northing] in UTM metres, not lon/lat or another CRS.');
  }
  return point;
}
