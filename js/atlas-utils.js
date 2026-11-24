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

export function formatNumber(val, decimals = 0) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(val);
}

// Distance from the origin to a segment, including segments with distant endpoints.
export function distanceToSegmentM(ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(ax + t * vx, ay + t * vy);
}
