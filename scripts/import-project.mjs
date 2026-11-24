import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseIes } from '../js/study-ies.js';
import { validateScene } from '../js/study-scene.js';
import { polygonAreaInCell } from '../js/study-geometry.js';
import { makePhotometry } from '../js/study-photometry.js';
import { utm, utmPoint, overlappingBuildings } from './project-geometry.mjs';
import { args, atomicWrite, command, diagnostic, numeric, parseCsv, pretty, problem, projectPath } from './project-io.mjs';

const usage = 'npm run import -- --project directory --out directory';
const fixtureColumns = ['id', 'x_m', 'y_m', 'height_m', 'lumens', 'dim', 'yaw_deg', 'tilt_deg', 'ies_file'];

async function importScene(root, report) {
  async function read(file, parse) {
    try {
      const bytes = await readFile(projectPath(root, file));
      report.inputHashes[file] = createHash('sha256').update(bytes).digest('hex');
      return parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch (error) {
      if (error.diagnostic) throw error;
      throw problem('INPUT', error.message, file ?? 'project.json', 'Check the manifest path and supply a valid UTF-8 input file.');
    }
  }

  const manifest = await read('project.json', JSON.parse);
  let crs;
  try { crs = utm(manifest.crs); } catch (error) {
    throw problem('CRS', error.message, 'project.json', 'Reproject to the local WGS 84 UTM zone in QGIS and declare its EPSG code.');
  }
  report.crs = crs;
  if (typeof manifest.verticalDatum !== 'string' || !manifest.verticalDatum.trim()) {
    throw problem('VERTICAL_DATUM', 'A vertical datum is required.', 'project.json', 'Specify the shared ground datum for all heights.');
  }
  for (const key of ['domain', 'receivers']) {
    const box = manifest[key];
    try {
      if (!Array.isArray(box) || box.length !== 4) throw new Error(key + ' requires four UTM coordinates.');
      utmPoint(box.slice(0, 2));
      utmPoint(box.slice(2));
    } catch (error) {
      throw problem('CRS_COORDINATES', error.message, 'project.json', 'Export the extent in ' + crs + '.', key);
    }
  }

  async function layer(key, type, convert) {
    const path = manifest.layers?.[key];
    const collection = await read(path, JSON.parse);
    if (collection?.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
      throw problem('LAYER', 'Expected a GeoJSON FeatureCollection.', path, 'Export this layer from QGIS in ' + crs + '.');
    }
    if (collection.crs !== undefined) {
      const name = collection.crs?.properties?.name;
      const match = typeof name === 'string' && name.match(/^(?:EPSG:|urn:ogc:def:crs:EPSG::)(\d+)$/i);
      if (!match || 'EPSG:' + match[1] !== crs) {
        throw problem('CRS', 'Layer CRS does not match the project CRS.', path, 'Reproject the layer to ' + crs + ' in QGIS.');
      }
    }
    return collection.features.flatMap((feature, i) => {
      const id = feature?.properties?.id ?? feature?.id ?? i + 1;
      try {
        const geometry = feature?.geometry;
        const parts = geometry?.type === type ? [geometry.coordinates] :
          geometry?.type === 'Multi' + type ? geometry.coordinates : null;
        if (!Array.isArray(parts) || !parts.length) throw new Error('Expected ' + type + ' or Multi' + type + ' geometry.');
        return parts.map((part, j) => {
          (type === 'Polygon' ? part.flat() : part).forEach(utmPoint);
          return convert(part, feature.properties ?? {}, parts.length > 1 ? ':' + (j + 1) : '');
        });
      } catch (error) {
        throw problem('FEATURE', error.message, path, 'Check geometry and required properties in ' + crs + '.', id);
      }
    });
  }

  const buildings = await layer('buildings', 'Polygon', (rings, p, suffix) => ({
    id: typeof p.id === 'string' && p.id.trim() ? p.id + suffix : undefined,
    rings, baseM: p.baseM, topM: p.topM, heightSource: p.heightSource,
    facadeReflectance: p.facadeReflectance, roofReflectance: p.roofReflectance
  }));
  const vegetation = await layer('vegetation', 'Polygon', rings => rings);
  const ground = await layer('ground', 'Polygon', (rings, p) => ({ rings, reflectance: p.reflectance }));
  const streetEdges = await layer('streetEdges', 'LineString', line => line);
  const fixtures = await read(manifest.fixtures, text => parseCsv(text, fixtureColumns));
  const lamps = [];
  const iesFiles = new Map();
  for (const [index, row] of fixtures.entries()) {
    try {
      const position = [...utmPoint([numeric(row.x_m, 'x_m'), numeric(row.y_m, 'y_m')]),
        numeric(row.height_m, 'height_m')];
      if (!iesFiles.has(row.ies_file)) {
        try {
          const parsed = await read(row.ies_file, parseIes);
          iesFiles.set(row.ies_file, parsed);
          report.photometry[row.ies_file] = parsed.metadata;
        } catch (error) {
          throw problem('IES', error.message, row.ies_file, 'Supply a valid Type C LM-63 file with TILT=NONE.', row.id);
        }
      }
      lamps.push({ id: row.id, position, lumens: numeric(row.lumens, 'lumens'), dim: numeric(row.dim, 'dim'),
        yawDeg: numeric(row.yaw_deg, 'yaw_deg'), tiltDeg: numeric(row.tilt_deg, 'tilt_deg'),
        photometry: iesFiles.get(row.ies_file).photometry });
    } catch (error) {
      if (error.diagnostic) throw error;
      throw problem('FIXTURE', error.message, manifest.fixtures, 'Check required columns, units, and fixture photometry.', row.id || index + 2);
    }
  }

  const scene = { id: manifest.id, kind: manifest.kind ?? 'surveyed', crs, verticalDatum: manifest.verticalDatum,
    provenance: manifest.provenance, domain: manifest.domain, receivers: manifest.receivers, planeM: manifest.planeM,
    defaultReflectance: manifest.defaultReflectance, buildings, vegetation, ground, streetEdges, lamps };
  let validated;
  try {
    validated = validateScene(scene);
    validated.lamps.forEach(makePhotometry);
    if (!validated.vegetation.some(rings => polygonAreaInCell(rings, validated.receivers) > 0)) {
      throw new Error('The receiver extent must include positive vegetated area.');
    }
  } catch (error) {
    throw problem('SCENE', error.message, 'project.json', 'Correct the named geometry, height, reflectance, or fixture field.');
  }
  const pair = overlappingBuildings(validated.buildings);
  if (pair) throw problem('OVERLAPPING_SOLIDS', 'Buildings overlap in footprint and height.', manifest.layers.buildings,
    'Remove intersecting volume or correct the base and roof heights.', pair);
  report.counts = { buildings: buildings.length, vegetation: vegetation.length, ground: ground.length,
    streetEdges: streetEdges.length, lamps: lamps.length };
  return scene;
}

await command(async () => {
  const options = args(usage, ['project', 'out'], ['project', 'out']);
  if (!options) return;
  const existing = await lstat(resolve(options.out, 'scene.json')).then(() => true, error => {
    if (error.code === 'ENOENT') return false;
    throw error;
  });
  if (existing) throw problem('OUTPUT_EXISTS', 'scene.json already exists.', options.out, 'Choose a fresh output directory.');
  const report = { type: 'night-atlas-preflight', version: 1, status: 'fail', diagnostics: [], inputHashes: Object.create(null), photometry: Object.create(null) };
  let scene;
  try {
    scene = await importScene(resolve(options.project), report);
  } catch (error) {
    report.diagnostics.push(diagnostic(error));
    await atomicWrite(options.out, 'preflight.json', pretty(report));
    throw error;
  }
  await atomicWrite(options.out, 'scene.json', pretty(scene));
  report.status = 'pass';
  await atomicWrite(options.out, 'preflight.json', pretty(report));
  console.log('Preflight passed for ' + scene.id + '.');
});
