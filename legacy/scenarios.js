export const SCENARIOS = {
  baseline: {
    id: "baseline",
    name: "Baseline Reference",
    tag: "Unmitigated 4000K",
    dimFactor: 1.0,
    curfewStartHour: 0,
    curfewEndHour: 0,
    ufr: 0.14,
    cctKelvin: 4000,
    capexPerFixture: 0
  },
  curfew: {
    id: "curfew",
    name: "Midnight Adaptive Dimming",
    tag: "50% Dimming 23:00–05:00",
    dimFactor: 0.5,
    curfewStartHour: 23,
    curfewEndHour: 5,
    ufr: 0.14,
    cctKelvin: 4000,
    capexPerFixture: 65
  },
  shield_warm: {
    id: "shield_warm",
    name: "Full-Cutoff + 2700K Retrofit",
    tag: "UFR 0.01 · 2700K + Curfew",
    dimFactor: 0.55,
    curfewStartHour: 23,
    curfewEndHour: 5,
    ufr: 0.01,
    cctKelvin: 2700,
    capexPerFixture: 280
  }
};
