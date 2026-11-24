import { computeGroundIlluminanceAt, computeLightSpreadRadiusM, traceFixture3D } from "./sandbox-physics.js";

// Retrofit scenarios override fixture spectra; baseline and dimming retain inventory specs.
export function effectiveFixture(fixture, scenario) {
  return {
    ...fixture,
    cct: scenario.id === "shield_warm" || scenario.spectralOverride ? scenario.cctKelvin : (fixture.cct ?? scenario.cctKelvin),
    ufr: scenario.id === "shield_warm" || scenario.spectralOverride ? scenario.ufr : (fixture.ufr ?? scenario.ufr)
  };
}

// Radiative Transfer, Walker's Law, Aerosol Scattering, Policy Compliance & BACI Engine
export function isCurfewActive(hour, startHour, endHour) {
  if (startHour === endHour) return false;
  if (startHour > endHour) return hour >= startHour || hour < endHour;
  return hour >= startHour && hour < endHour;
}

export function spectralScatteringFactor(cctKelvin) {
  return Math.max(0.55, Math.min(1.25, 0.42 + 0.58 * (cctKelvin / 4000)));
}

export function melatoninSuppressionIndex(cctKelvin) {
  return Math.max(0.32, Math.min(1.2, 0.18 + 0.82 * (cctKelvin / 4000)));
}

export function walkersLawSkyglow(radianceNtl, distanceKm = 1.0, aerosolTau = 0.2) {
  const safeDist = Math.max(0.5, distanceKm);
  const aerosolMultiplier = 1.0 + 0.65 * Math.max(0.02, aerosolTau);
  return (radianceNtl * aerosolMultiplier) / Math.pow(safeDist, 2.5);
}

export function computeSkyViewFactor(buildingHeightM = 0, canyonHalfWidthM = 15) {
  const h = Math.max(0, Number(buildingHeightM) || 0);
  const w = Math.max(2, Number(canyonHalfWidthM) || 15);
  if (h === 0) return 1.0;
  const svf = 1 - h / Math.sqrt(h * h + w * w);
  return Math.max(0.25, Math.min(1.0, svf));
}

function scenarioDim(scenario, localHour, customDim) {
  return customDim ?? (isCurfewActive(localHour, scenario.curfewStartHour, scenario.curfewEndHour) ? scenario.dimFactor : 1);
}

export function comparisonGroundRadii(fixtures, scenarios) {
  return fixtures.map((fixture) => Math.max(...scenarios.map((scenario) => {
    const effective = effectiveFixture(fixture, scenario);
    return computeLightSpreadRadiusM(effective.heightM, effective.ufr);
  })));
}

export function evaluateScenario(city, scenario, localHour, { buildings, groundRadii, customDim = null, customTau = null }) {
  const dim = scenarioDim(scenario, localHour, customDim);
  const traces = city.fixtures.map((fixture, index) => traceFixture3D(
    effectiveFixture(fixture, scenario), buildings, dim, city.surfaceAlbedo ?? 0.14, 0.25,
    { groundRadiusM: groundRadii[index] }
  ));
  return { traces, metrics: computeScenarioMetrics(city, scenario, localHour, customDim, customTau, traces) };
}

export function computeScenarioMetrics(city, scenario, localHour, customDim = null, customTau = null, traces = []) {
  const fixtures = (city.fixtures || []).map((f) => effectiveFixture(f, scenario));
  const n = fixtures.length;
  const curfewOn = isCurfewActive(localHour, scenario.curfewStartHour, scenario.curfewEndHour);
  const activeDim = scenarioDim(scenario, localHour, customDim);
  const aerosolTau = customTau !== null ? customTau : (city.aerosolTau ?? 0.22);
  const rhoGround = Math.max(0.04, Math.min(0.85, Number(city.surfaceAlbedo ?? 0.14)));
  const rhoWall = 0.25;

  const nightHoursYear = 4100;
  const curfewHoursYear = ((scenario.curfewEndHour - scenario.curfewStartHour + 24) % 24) * 365;
  const fullHoursYear = Math.max(0, nightHoursYear - curfewHoursYear);

  const totalWattage = fixtures.reduce((acc, f) => acc + (f.wattage || 120), 0);
  const annualKwh =
    (totalWattage * (fullHoursYear * 1.0 + curfewHoursYear * scenario.dimFactor)) / 1000;
  const annualCost = annualKwh * city.tariffPerKwh;
  const totalCapex = n * scenario.capexPerFixture;

  // Per-fixture area-integrated cosine-power illuminance (using 3D ray trace when available)
  let luxSum = 0;
  let weightedSvfSum = 0;
  const rFracs = [0.15, 0.35, 0.55, 0.75, 0.92];
  for (const [index, f] of fixtures.entries()) {
    const trace = traces[index];
    const w = f.wattage || 120;
    const h = Math.max(1, f.heightM || 10);
    if (trace) {
      luxSum += trace.meanGroundLux;
    } else {
      const spreadM = computeLightSpreadRadiusM(h, f.ufr);
      let wLux = 0;
      let wArea = 0;
      for (const rf of rFracs) {
        const r = Math.max(1.0, rf * spreadM);
        wLux += computeGroundIlluminanceAt(r, h, w, f.efficacyLmW || 130, activeDim, f.ufr) * r;
        wArea += r;
      }
      luxSum += wArea > 0 ? wLux / wArea : 0;
    }
    const svf = trace?.directEscapeFactor ?? (typeof f.skyViewFactor === "number" ? f.skyViewFactor : 1.0);
    weightedSvfSum += svf * w;
  }
  const meanGroundLux = n > 0 ? luxSum / n : 0;
  const meanSkyView = totalWattage > 0 ? weightedSvfSum / totalWattage : 1.0;

  // Radiative uplight combining direct UFR, 3D canopy escape, ground albedo, and 1-bounce wall reflection
  const refTotalWattage = 16 * 120;
  const fixtureFluxScale = n > 0 ? totalWattage / refTotalWattage : 0;
  const weighted = (fn) =>
    totalWattage > 0 ? fixtures.reduce((sum, f, index) => sum + (f.wattage || 120) * fn(f, traces[index]), 0) / totalWattage : 0;
  const refDenom = 0.14 + 0.14 * 0.86;
  const spectralUplight = weighted((f, trace) => {
    const directEsc = trace?.directEscapeFactor ?? (f.skyViewFactor ?? 1.0);
    const groundEsc = trace?.groundEscapeFactor ?? (f.skyViewFactor ?? 1.0);
    const wallFrac = trace?.wallInterceptFraction ?? 0;
    const upwardFraction =
      f.ufr * directEsc +
      (1 - f.ufr) * (1 - wallFrac) * rhoGround * groundEsc +
      (1 - f.ufr) * wallFrac * rhoWall * 0.5 * directEsc;
    return (upwardFraction / refDenom) * spectralScatteringFactor(f.cct);
  });
  const blueFactor = weighted((f) => spectralScatteringFactor(f.cct));
  const msi = weighted((f) => melatoninSuppressionIndex(f.cct));
  const modeledRadiance =
    city.baselineViirsRadiance * fixtureFluxScale * activeDim * spectralUplight;

  const effectiveSkyFlux = walkersLawSkyglow(modeledRadiance, 1.0, aerosolTau);
  const kCal = Number.isFinite(city.kCal) && city.kCal > 0 ? city.kCal : 0.25;
  const zenithSkyMag = city.naturalSkyMag - 2.5 * Math.log10(1 + kCal * effectiveSkyFlux);

  return {
    annualKwh,
    annualCost,
    totalCapex,
    meanGroundLux,
    modeledRadiance,
    zenithSkyMag,
    activeDim,
    curfewOn,
    blueFactor,
    msi,
    aerosolTau,
    meanSkyView,
    rhoGround
  };
}

export function computeBaciStats(tBefore, tAfter, cBefore, cAfter) {
  const groups = [tBefore, tAfter, cBefore, cAfter];
  if (groups.some((g) => !Array.isArray(g) || g.length < 2 || !g.every(Number.isFinite))) {
    throw new RangeError("BACI requires at least two finite observations per group.");
  }
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  const variance = (arr, m) =>
    arr.length > 1
      ? arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / (arr.length - 1)
      : 0;

  const mTB = mean(tBefore);
  const mTA = mean(tAfter);
  const mCB = mean(cBefore);
  const mCA = mean(cAfter);

  const deltaBaci = (mTA - mTB) - (mCA - mCB);
  const se = Math.sqrt(
    variance(tBefore, mTB) / Math.max(1, tBefore.length) +
      variance(tAfter, mTA) / Math.max(1, tAfter.length) +
      variance(cBefore, mCB) / Math.max(1, cBefore.length) +
      variance(cAfter, mCA) / Math.max(1, cAfter.length)
  );
  const tStat = se > 0 ? deltaBaci / se : null;
  const ciHalf = 1.96 * se;

  return {
    deltaBaci,
    se,
    tStat,
    ciLow: se > 0 ? deltaBaci - ciHalf : null,
    ciHigh: se > 0 ? deltaBaci + ciHalf : null,
    significant: se > 0 && Math.abs(tStat) > 1.96
  };
}

export function computeCalibrationMetrics(pairs) {
  if (!pairs.length) return { r2: null, rmse: null, meanBias: null };
  const obsMean = pairs.reduce((s, p) => s + p.observed, 0) / pairs.length;
  let ssRes = 0;
  let ssTot = 0;
  let biasSum = 0;
  for (const p of pairs) {
    ssRes += Math.pow(p.observed - p.modeled, 2);
    ssTot += Math.pow(p.observed - obsMean, 2);
    biasSum += p.modeled - p.observed;
  }
  const rmse = Math.sqrt(ssRes / pairs.length);
  const meanBias = biasSum / pairs.length;
  // R^2 is undefined when observed values have zero variance (ssTot === 0)
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : null;
  return { r2, rmse, meanBias };
}

export function solveOptimalKCal(pairs, mu0 = 21.95, baseKCal = 0.25) {
  if (!Array.isArray(pairs) || !pairs.length) {
    return { optimalKCal: baseKCal, calibratedPairs: [], calibratedMetrics: { r2: null, rmse: null, meanBias: null } };
  }
  const fluxSamples = pairs
    .map((p) => {
      const fSky = (Math.pow(10, 0.4 * Math.max(0, mu0 - p.modeled)) - 1) / Math.max(1e-6, baseKCal);
      const yObs = Math.pow(10, 0.4 * Math.max(0, mu0 - p.observed)) - 1;
      return { ...p, fSky: Math.max(1e-4, fSky), yObs: Math.max(0, yObs) };
    })
    .filter((s) => Number.isFinite(s.fSky) && Number.isFinite(s.yObs));

  if (!fluxSamples.length) {
    return { optimalKCal: baseKCal, calibratedPairs: pairs, calibratedMetrics: computeCalibrationMetrics(pairs) };
  }

  // Coarse + fine grid search on magnitude-scale SSE to find exact least-squares k_cal
  let bestK = baseKCal;
  let bestSse = Infinity;
  const evalSse = (k) =>
    fluxSamples.reduce((acc, s) => {
      const modMag = mu0 - 2.5 * Math.log10(1 + k * s.fSky);
      return acc + Math.pow(s.observed - modMag, 2);
    }, 0);

  for (let k = 0.02; k <= 1.5; k += 0.005) {
    const sse = evalSse(k);
    if (sse < bestSse) {
      bestSse = sse;
      bestK = k;
    }
  }
  for (let k = Math.max(0.005, bestK - 0.01); k <= bestK + 0.01; k += 0.0002) {
    const sse = evalSse(k);
    if (sse < bestSse) {
      bestSse = sse;
      bestK = k;
    }
  }

  const optimalKCal = Number(bestK.toFixed(4));
  const calibratedPairs = fluxSamples.map((s) => ({
    id: s.id,
    observed: s.observed,
    modeled: Number((mu0 - 2.5 * Math.log10(1 + optimalKCal * s.fSky)).toFixed(2))
  }));
  return {
    optimalKCal,
    calibratedPairs,
    calibratedMetrics: computeCalibrationMetrics(calibratedPairs)
  };
}

export function convertNelmOrBortleToSqm({ nelm = null, bortle = null } = {}) {
  const BORTLE_TABLE = {
    1: { sqm: 21.95, nelm: 7.8, label: "Class 1 · Excellent Dark Sky" },
    2: { sqm: 21.6, nelm: 7.3, label: "Class 2 · Typical Truly Dark Site" },
    3: { sqm: 21.3, nelm: 6.8, label: "Class 3 · Rural Sky" },
    4: { sqm: 20.8, nelm: 6.3, label: "Class 4 · Rural/Suburban Transition" },
    5: { sqm: 19.8, nelm: 5.8, label: "Class 5 · Suburban Sky" },
    6: { sqm: 19.1, nelm: 5.3, label: "Class 6 · Bright Suburban Sky" },
    7: { sqm: 18.5, nelm: 4.8, label: "Class 7 · Suburban/Urban Transition" },
    8: { sqm: 18.0, nelm: 4.3, label: "Class 8 · City Sky" },
    9: { sqm: 17.4, nelm: 3.8, label: "Class 9 · Inner-City Sky" }
  };
  if (Number.isFinite(nelm)) {
    const clampedNelm = Math.max(1.0, Math.min(7.8, Number(nelm)));
    // Schaefer (1990) / Crumey (2014) empirical zenith conversion for naked-eye limiting magnitude
    const sqm = Number(Math.max(16.5, Math.min(22.0, 14.5 + 0.96 * clampedNelm)).toFixed(2));
    const estBortle = Math.max(1, Math.min(9, Math.round(9 - (clampedNelm - 3.8) * 1.9)));
    return { sqm, nelm: clampedNelm, bortle: estBortle, label: BORTLE_TABLE[estBortle].label };
  }
  const bClass = Math.max(1, Math.min(9, Math.round(Number(bortle) || 6)));
  const entry = BORTLE_TABLE[bClass];
  return { sqm: entry.sqm, nelm: entry.nelm, bortle: bClass, label: entry.label };
}

export function auditMunicipalInventory(fixtures) {
  return fixtures
    .map((f) => {
      const nonCompliantUfr = f.ufr > 0.01;
      const nonCompliantCct = f.cct > 3000;
      const capex = nonCompliantUfr || nonCompliantCct ? 280 : 65;
      const annualKwhSaved = (f.wattage * 2190 * 0.45) / 1000;
      const fixturePropertyScore =
        (f.ufr - 0.01) * 100 + (spectralScatteringFactor(f.cct) - spectralScatteringFactor(2700)) * 25;
      const priorityScore = (fixturePropertyScore + annualKwhSaved * 0.25) / Math.max(1, capex);
      return {
        ...f,
        compliant: !nonCompliantUfr && !nonCompliantCct,
        capex,
        annualKwhSaved,
        priorityScore
      };
    })
    .sort((a, b) => {
      if (a.compliant !== b.compliant) return a.compliant ? 1 : -1;
      return b.priorityScore - a.priorityScore;
    });
}

export function evaluatePolicyCompliance(scenario, metrics) {
  const checks = [
    { label: "UFR ≤ 1%", pass: scenario.ufr <= 0.01 },
    { label: "CCT ≤ 3000K", pass: scenario.cctKelvin <= 3000 },
    { label: "Curfew configured", pass: scenario.curfewStartHour !== scenario.curfewEndHour },
    { label: "Mean ≥ 5 lx", pass: metrics.meanGroundLux >= 5.0 }
  ];
  const score = checks.filter((c) => c.pass).length;
  return { checks, score, total: checks.length };
}

export function computeSensitivitySweep(city, baseScenario, localHour, customTau = null, buildings = []) {
  const ufrSteps = [0.0, 0.02, 0.05, 0.1, 0.14, 0.2];
  const ccts = [2700, 3000, 4000];
  const scenarioAt = (cct, ufr) => ({ ...baseScenario, ufr, cctKelvin: cct, spectralOverride: true });
  const groundRadii = comparisonGroundRadii(city.fixtures, ufrSteps.map((ufr) => scenarioAt(ccts[0], ufr)));
  return ccts.map((cct) => ({
    cct,
    points: ufrSteps.map((ufr) => {
      const { metrics } = evaluateScenario(city, scenarioAt(cct, ufr), localHour, { buildings, groundRadii, customTau });
      return { ufrPct: ufr * 100, zenithSkyMag: metrics.zenithSkyMag };
    })
  }));
}
