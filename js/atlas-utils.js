export function summarizeGeoJson(geojson) {
  const features = geojson?.features || [];
  let sumLon = 0;
  let sumLat = 0;
  let count = 0;
  for (const feat of features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const coords =
      geom.type === "Point"
        ? [geom.coordinates]
        : geom.type === "Polygon"
          ? geom.coordinates[0]
          : geom.type === "MultiPolygon"
            ? geom.coordinates[0][0]
            : [];
    for (const pt of coords) {
      if (Array.isArray(pt) && pt.length >= 2) {
        sumLon += pt[0];
        sumLat += pt[1];
        count++;
      }
    }
  }
  return {
    featureCount: features.length,
    centroid: count > 0 ? [sumLon / count, sumLat / count] : null
  };
}

export const METRES_PER_DEGREE_LAT = 111320;

export const metresPerDegreeLon = latitude => METRES_PER_DEGREE_LAT * Math.cos(latitude * Math.PI / 180);

export function formatNumber(val, decimals = 0) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(val);
}
