export function wrapLongitude(lon) {
  return Math.abs(lon) <= 180 ? lon : ((lon % 360 + 540) % 360) - 180;
}

export function mapCenter(lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return [wrapLongitude(lon), Math.max(-85, Math.min(85, lat))];
}

export function summarizeGeoJson(geojson) {
  const requireValid = valid => { if (!valid) throw new Error('Invalid GeoJSON geometry'); };
  requireValid(geojson?.type === 'FeatureCollection' && Array.isArray(geojson.features));
  let firstLon, sumLon = 0, sumLat = 0, count = 0;
  function position(point) {
    requireValid(Array.isArray(point) && point.length >= 2 && point.every(Number.isFinite) &&
      Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90);
    firstLon ??= point[0];
    sumLon += wrapLongitude(point[0] - firstLon);
    sumLat += point[1];
    count++;
  }
  function list(items, min, visit) {
    requireValid(Array.isArray(items) && items.length >= min);
    items.forEach(visit);
  }
  const line = points => list(points, 2, position);
  const polygon = rings => list(rings, 1, ring => {
    list(ring, 4, position);
    requireValid(ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]);
  });
  function geometry(g) {
    switch (g?.type) {
      case 'Point': return position(g.coordinates);
      case 'MultiPoint': return list(g.coordinates, 0, position);
      case 'LineString': return line(g.coordinates);
      case 'MultiLineString': return list(g.coordinates, 0, line);
      case 'Polygon': return polygon(g.coordinates);
      case 'MultiPolygon': return list(g.coordinates, 0, polygon);
      case 'GeometryCollection': return list(g.geometries, 0, geometry);
      default: throw new Error('Use a supported GeoJSON geometry type.');
    }
  }
  for (const feature of geojson.features) {
    requireValid(feature?.type === 'Feature');
    if (feature.geometry !== null) geometry(feature.geometry);
  }
  return { featureCount: geojson.features.length,
    centroid: count ? mapCenter(firstLon + sumLon / count, sumLat / count) : null };
}

export const METRES_PER_DEGREE_LAT = 111320;

export const metresPerDegreeLon = latitude => METRES_PER_DEGREE_LAT * Math.cos(latitude * Math.PI / 180);

export function formatNumber(val, decimals = 0) {
  if (!Number.isFinite(val)) return "Unavailable";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(val);
}
