import { SYNTHETIC_DOWN_EXPONENT } from './study-photometry.js';

const rectangle = (west, south, east, north) => [[[west, south], [east, south], [east, north], [west, north]]];

const buildingHeightM = 12;
const facadeReflectance = 0.40;
const roofReflectance = 0.20;
const backgroundReflectance = 0.15;
const streetReflectance = 0.10;
const vegetationReflectance = 0.20;

export function syntheticCorridor() {
  const vegetation = [rectangle(12, -30, 36, 30), rectangle(-22, -30, -12, 30)];
  return {
    id: 'synthetic-park-edge-v2', kind: 'synthetic', crs: 'Local east/north in metres, ground datum 0 m',
    provenance: 'Constructed Night Atlas example, MIT. Coordinates, reflectances and photometry are illustrative.',
    domain: [-300, -300, 300, 300], receivers: [-24, -36, 36, 36], planeM: 20,
    defaultReflectance: backgroundReflectance,
    streetEdges: [[[-4, -120], [-4, 120]], [[4, -120], [4, 120]]],
    vegetation,
    ground: [
      { rings: rectangle(-4, -240, 4, 240), reflectance: streetReflectance },
      ...vegetation.map(rings => ({ rings, reflectance: vegetationReflectance }))
    ],
    buildings: [
      { id: 'edge-building', rings: rectangle(6, -15, 10, 15), baseM: 0, topM: buildingHeightM,
        facadeReflectance, roofReflectance, heightSource: 'Synthetic design' },
      { id: 'opposite-building', rings: rectangle(-10, -15, -6, 15), baseM: 0, topM: buildingHeightM,
        facadeReflectance, roofReflectance, heightSource: 'Synthetic design' }
    ],
    lamps: [-20, 0, 20].map((y, i) => ({
      id: 'L' + (i + 1), position: [2, y, 8], lumens: 9600, dim: 1, yawDeg: 0, tiltDeg: 0,
      photometry: { upwardFraction: 0.07, downExponent: SYNTHETIC_DOWN_EXPONENT, upExponent: 0.4 }
    }))
  };
}
