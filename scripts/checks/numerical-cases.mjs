import { surfaceGlow, MOUNTED_SKY } from '../../js/model/surface-sky.js';
import { emptyGeometry, toEnu } from '../../js/model/scene-geometry.js';
import { directHorizontalLuxAt } from '../../js/model/ground-photometry.js';
import { previewFixture, previewGroundIlluminanceAt } from '../../js/model/atlas-preview-physics.js';
import { directionalGlow } from '../../js/model/observing-model.js';
import { buildingLightTransport, readTransportScene } from '../../js/model/building-light-transport.js';

const relative = (a, b) => Math.abs(a - b) / Math.abs(b);
const fixture = { lon: 0, lat: 0, heightM: 10, wattage: 120, efficacyLmW: 130, ufr: 0.14 };

export function runBenchmarks(sceneJson) {
  const checks = [];
  function check(name, cases, metric, tolerance, reference, units = 'relative') {
    const worst = Math.max(...cases.map((c) => c[metric]));
    checks.push({
      name,
      n: cases.length,
      metric,
      worst,
      tolerance,
      units,
      passed: Number.isFinite(worst) && worst <= tolerance,
      reference,
      cases,
    });
  }

  checkGroundPhotometry(check);
  checkShadows(check);
  checkSkyRadiance(check);
  checkMountedLamps(check);
  checkSurfaceTransport(check, sceneJson);
  return checks;
}

function checkGroundPhotometry(check) {
  const photometry = [];
  for (const radiusM of [0, 5, 20, 100])
    for (const lampHeightM of [4, 8, 20])
      for (const receiverHeightM of [0, 1])
        for (const exponent of [0, 1, 1.7]) {
          const h = lampHeightM - receiverHeightM,
            downwardLm = 120 * 130 * 0.86;
          const expected =
            (downwardLm * (exponent + 1) * h ** (exponent + 1)) /
            (2 * Math.PI * (radiusM ** 2 + h ** 2) ** ((exponent + 3) / 2));
          const actual = directHorizontalLuxAt({
            radiusM,
            lampHeightM,
            receiverHeightM,
            downwardLm,
            exponent,
          });
          photometry.push({
            radiusM,
            lampHeightM,
            receiverHeightM,
            exponent,
            actual,
            expected,
            relativeError: relative(actual, expected),
          });
        }
  check(
    'Direct receiver photometry',
    photometry,
    'relativeError',
    1e-12,
    'Closed-form cosine-power point-source illuminance; 13,416 downward lm.'
  );
  const preview = [];
  for (const r of [0, 5, 20, 100])
    for (const h of [4, 8, 20])
      for (const dim of [0.1, 0.5, 1]) {
        const expected = (120 * 130 * 0.86 * dim * 2.7 * h ** 2.7) / (2 * Math.PI * (r * r + h * h) ** 2.35);
        const actual = previewGroundIlluminanceAt(r, h, 120, 130, dim, 0.14);
        preview.push({ r, h, dim, actual, expected, relativeError: relative(actual, expected) });
      }
  check(
    'Public preview point illuminance',
    preview,
    'relativeError',
    1e-12,
    'Closed-form reference evaluated independently of the production helper.'
  );
}

function checkShadows(check) {
  const R = 31.75,
    diskArea = Math.PI * R * R;
  const wall = [
    {
      heightM: 30,
      facadeReflectance: 0,
      ring: [
        [5, -200],
        [6, -200],
        [6, 200],
        [5, 200],
        [5, -200],
      ].map((p) => p.map((x) => x / 111320)),
    },
  ];
  const open = previewFixture(fixture, [], 1, { groundRadiusM: R });
  const blocked = previewFixture(fixture, wall, 1, { groundRadiusM: R });
  const expectedOpen = (13416 * (1 - (10 / Math.hypot(10, R)) ** 2.7)) / diskArea;
  let blockedFlux = 0;
  for (let i = 0; i < 200000; i++) {
    const dr = (R - 5) / 200000,
      r = 5 + (i + 0.5) * dr;
    blockedFlux +=
      ((13416 * 2.7 * 10 ** 2.7) / (2 * Math.PI * (r * r + 100) ** 2.35)) * 2 * Math.acos(5 / r) * r * dr;
  }
  const expectedWall = expectedOpen - blockedFlux / diskArea;
  check(
    'Disk mean illuminance',
    [
      {
        case: 'open',
        actual: open.directMeanLux,
        expected: expectedOpen,
        relativeError: relative(open.directMeanLux, expectedOpen),
      },
      {
        case: 'opaque wall at 5 m',
        actual: blocked.directMeanLux,
        expected: expectedWall,
        relativeError: relative(blocked.directMeanLux, expectedWall),
      },
    ],
    'relativeError',
    0.001,
    'Exact open-disk flux integral; wall reference subtracts a 200,000-bin independent radial integral of the circular segment.'
  );
  const expectedShadow = (R * R * Math.acos(5 / R) - 5 * Math.sqrt(R * R - 25)) / diskArea;
  check(
    'Opaque wall shadow area',
    [
      {
        actual: blocked.shadowedFraction,
        expected: expectedShadow,
        absoluteError: Math.abs(blocked.shadowedFraction - expectedShadow),
      },
    ],
    'absoluteError',
    0.0002,
    'Exact circle-segment area divided by disk area.',
    'fraction of disk'
  );
  const visibility = [1, 2, 5, 10, 20].map(riseM => {
    const obstacle = { ...wall[0], heightM: fixture.heightM + riseM,
      ring: wall[0].ring.map(([x, y]) => [x, y / 20]) };
    const actual = previewFixture(fixture, [obstacle]).upwardVisibility;
    const expected = 1 - Math.atan2(10 * riseM, 5 * Math.hypot(5, 10, riseM)) / Math.PI;
    return { riseM, actual, expected, absoluteError: Math.abs(actual - expected) };
  });
  check(
    'Upward visibility past a wall', visibility, 'absoluteError', .002,
    'Exact solid angle of a 20 m wide vertical rectangle at 5 m, above lamp height.',
    'fraction of hemisphere'
  );
}

function referenceGlow(distanceM, altitudeDeg, opticalDepth, steps, heightM = 0) {
  const el = (altitudeDeg * Math.PI) / 180,
    vy = Math.cos(el),
    vz = Math.sin(el),
    start = heightM / vz,
    ds = (8000 - heightM) / vz / steps;
  const beta = opticalDepth / 8000,
    intensity = (15600 * 0.14) / (2 * Math.PI * 683);
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const s = start + i * ds,
      y = s * vy - distanceM,
      z = s * vz - heightM,
      r = Math.hypot(y, z),
      c = -(y * vy + z * vz) / r;
    const phase =
      (0.7 * 3 * (1 + c * c)) / (16 * Math.PI) +
      (0.3 * (1 - 0.6 * 0.6)) / (4 * Math.PI * (1 + 0.6 * 0.6 - 1.2 * c) ** 1.5);
    sum +=
      (((i === 0 || i === steps ? 1 : i % 2 ? 4 : 2) * intensity) / (r * r)) *
      beta *
      phase *
      Math.exp(-beta * (r + s));
  }
  return (sum * ds) / 3;
}

function checkSkyRadiance(check) {
  const radiance = [];
  for (const distanceM of [100, 1000, 10000])
    for (const altitudeDeg of [10, 45, 90]) {
      const opticalDepth = 0.05,
        lamp = { ...fixture, lon: 0, lat: distanceM / 111195 };
      const actual = directionalGlow([lamp], { latitudeDeg: 0, longitudeDeg: 0 }, altitudeDeg, 0, {
        opticalDepth,
        subdivisions: 256,
      }).radianceWm2sr;
      const refined = directionalGlow([lamp], { latitudeDeg: 0, longitudeDeg: 0 }, altitudeDeg, 0, {
        opticalDepth,
        subdivisions: 1024,
      }).radianceWm2sr;
      const expected = referenceGlow(distanceM, altitudeDeg, opticalDepth, 200000);
      const referenceFine = referenceGlow(distanceM, altitudeDeg, opticalDepth, 400000);
      radiance.push({
        distanceM,
        altitudeDeg,
        opticalDepth,
        actual,
        refined,
        expected: referenceFine,
        relativeError: relative(actual, referenceFine),
        relativeRefinement: relative(actual, refined),
        referenceRefinement: relative(expected, referenceFine),
      });
    }
  check(
    'Direct sky radiance vs independent integration',
    radiance,
    'relativeError',
    0.005,
    'Composite Simpson integration in metres, 400,000 intervals; same physics, independently implemented integrand.'
  );
  check(
    'Independent radiance reference stability',
    radiance,
    'referenceRefinement',
    1e-7,
    '200,000 versus 400,000 physical path intervals.'
  );
  check(
    'Direct sky radiance refinement',
    radiance,
    'relativeRefinement',
    0.005,
    'Production 256 versus 1,024 log-Gauss subdivisions.'
  );
}

function checkMountedLamps(check) {
  const mountedCases = [];
  const originSite = { latitudeDeg: 0, longitudeDeg: 0 };
  const sceneGeometry = emptyGeometry(originSite);
  for (const distanceM of [5, 20, 100])
    for (const altitudeDeg of [10, 35, 70, 90]) {
      const lamp = { ...fixture, lat: distanceM / 111195 };
      // The pole is vertical in the local frame. Its top shares the foot's north coordinate.
      const northM = toEnu(0, lamp.lat, 0, sceneGeometry.frame)[1];
      const model = (transportVersion) =>
        surfaceGlow([lamp], originSite, altitudeDeg, 0, [], { sceneGeometry, transportVersion })
          .radianceWm2sr;
      const previous = model('surface-glow/2-field'),
        actual = model(MOUNTED_SKY);
      const expected = referenceGlow(northM, altitudeDeg, 0.05, 800000, lamp.heightM);
      const coarse = referenceGlow(northM, altitudeDeg, 0.05, 400000, lamp.heightM);
      mountedCases.push({
        northM,
        altitudeDeg,
        heightM: lamp.heightM,
        previous,
        actual,
        expected,
        previousError: relative(previous, expected),
        relativeError: relative(actual, expected),
        referenceRefinement: relative(expected, coarse),
      });
    }
  check(
    'Mounted lamp sky radiance',
    mountedCases,
    'relativeError',
    1e-8,
    'Independent Simpson integration from the exact height crossing, 800,000 intervals. The previous solver uses the same lamp and observer positions.'
  );
  check(
    'Mounted lamp reference stability',
    mountedCases,
    'referenceRefinement',
    1e-6,
    'Difference between 400,000 and 800,000 Simpson intervals.'
  );
}

function checkSurfaceTransport(check, sceneJson) {
  const scene = readTransportScene(sceneJson);
  const transport = [];
  for (const rho of [0, 0.2, 0.6]) {
    const input = structuredClone(scene);
    input.geometry.rectangles[0].reflectance = rho;
    const runs = [8, 16, 32].map((cells) =>
      buildingLightTransport(input, { cells, subdivisions: cells * 32 })
    );
    if (runs.some((r) => r.status !== 'supported')) throw new Error('Unsupported benchmark transport');
    for (const endpoint of ['radianceWm2sr', 'observerLux'])
      transport.push({
        reflectance: rho,
        endpoint,
        coarse: runs[0][endpoint],
        medium: runs[1][endpoint],
        fine: runs[2][endpoint],
        relativeError: relative(runs[0][endpoint], runs[2][endpoint]),
        fineRefinement: relative(runs[1][endpoint], runs[2][endpoint]),
      });
  }
  check(
    'Surface transport refinement',
    transport,
    'relativeError',
    2e-5,
    '8 m square test scene. Compare the default 8×8 / 256 grid with 32×32 / 1,024 to check numerical convergence. This comparison does not establish field accuracy.'
  );
  const vacuum = structuredClone(scene);
  vacuum.band.opticalDepth = [0];
  const square = buildingLightTransport(vacuum, { cells: 32, subdivisions: 256 });
  let expectedIntercept = 0;
  for (let i = 0; i < 200000; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / 200000,
      r = 4 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    expectedIntercept += ((15600 / 683) * 0.86 * (1 - (10 / Math.hypot(10, r)) ** 2.7)) / 200000;
  }
  check(
    'Surface intercepted power',
    [
      {
        actual: square.bins[0].budget.interceptedW,
        expected: expectedIntercept,
        relativeError: relative(square.bins[0].budget.interceptedW, expectedIntercept),
      },
    ],
    'relativeError',
    2e-7,
    'Independent angular integral of an 8 m square at 10 m lamp height, no extinction; 200,000 azimuth samples.'
  );
  const intercept = transportVersion => surfaceGlow(scene.fixtures, scene.observing,
    scene.altitudeDeg, scene.azimuthDeg, scene.geometry.rectangles,
    { sceneGeometry: scene.geometry, opticalDepth: 0, transportVersion }).budget.interceptedW;
  const actual = intercept(MOUNTED_SKY), previous = intercept('surface-glow/3-mounted');
  check(
    'Planner surface intercepted power',
    [{ actual, previous, expected: expectedIntercept, relativeError: relative(actual, expectedIntercept),
      previousError: relative(previous, expectedIntercept) }],
    'relativeError', .0005,
    'Same independent angular integral with the default 4×4 planner grid. The previous grid used cell centres.'
  );
}
