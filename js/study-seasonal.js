import { ARM_NAMES, runStudy } from './study.js';

const surfaces = [
  { id: 'asphalt', label: 'Bare asphalt', reflectance: 0.14 },
  { id: 'snow', label: 'Winter snow', reflectance: 0.70 }
];

export function runSeasonalStudy(scene, options) {
  return surfaces.map(surface => {
    const result = runStudy({
      ...scene,
      defaultReflectance: surface.reflectance,
      ground: scene.ground.map(patch => ({ ...patch, reflectance: surface.reflectance }))
    }, options);
    return {
      ...surface,
      arms: Object.fromEntries(Object.keys(ARM_NAMES).map(arm => {
        const upward = result.upward[arm];
        return [arm, {
          meanVegetationLux: result.ground.meanLux[arm],
          lowAngleLm: upward.lowAngleLm,
          nearNadirLm: upward.bins.find(bin => bin.minDeg === 75 && bin.maxDeg === 90).upwardLm
        }];
      }))
    };
  });
}
