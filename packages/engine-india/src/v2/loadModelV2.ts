import { DAYS, MONTH_DAYS, STEPS_PER_DAY, STEP_H, TOTAL_STEPS } from "../constants.js";
import type { ClimateCell } from "./climatology.js";
import type { InputV2, LoadClimateZone } from "./contractsV2.js";

const BRACKET_INR: Record<string, number> = {
  LT1500: 1200, "1500_2500": 2000, "2500_4000": 3250, "4000_8000": 6000, GT8000: 10000,
};
const PRESET_KWH: Record<string, number> = {
  LOW_150: 150, AVG_300: 300, AC_600: 600, VILLA_1000: 1000, SME_1500: 1500,
};

// Typical Indian residential 24-hour shape (peaks ~08:00, 15:00, 21:00 IST)
const BASE_SHAPE_24 = [
  0.48, 0.42, 0.4, 0.38, 0.4, 0.5, 0.72, 1.05, 1.35, 1.0, 0.78, 0.72,
  0.75, 0.85, 1.15, 1.35, 1.1, 0.9, 0.95, 1.15, 1.35, 1.55, 1.4, 0.95,
];

// AC usage diurnal shape (peaks 13:00-17:00 & 22:00-05:00 IST)
const AC_SHAPE_24 = [
  1.1, 1.0, 0.9, 0.8, 0.7, 0.3, 0.1, 0.1, 0.2, 0.3, 0.5, 0.8,
  1.1, 1.5, 1.7, 1.7, 1.5, 0.9, 0.6, 0.5, 0.7, 1.1, 1.4, 1.3,
];

const SEASONAL_MULT: Record<LoadClimateZone, number[]> = {
  NORTH_CENTRAL_PLAINS: [0.78, 0.84, 0.96, 1.25, 1.30, 1.24, 1.02, 0.98, 0.96, 0.94, 0.82, 0.78],
  HOT_DRY: [0.80, 0.86, 1.00, 1.25, 1.30, 1.20, 0.98, 0.95, 0.95, 0.94, 0.84, 0.80],
  COASTAL_HUMID: [0.92, 0.96, 1.04, 1.08, 1.08, 1.02, 0.98, 0.96, 0.98, 1.00, 0.96, 0.92],
  HIMALAYAN_COLD: [1.25, 1.20, 1.05, 0.90, 0.85, 0.85, 0.88, 0.88, 0.90, 0.98, 1.12, 1.25],
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LoadModelV2Result {
  totalStepKwh: Float64Array;
  baseNonAcStepKwh: Float64Array;
  acStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
  monthlyKwh: number[];
  acAnnualKwh: number;
  meanBaseCriticalKw: number;
  meanCriticalKw: number;
  meanEveningCriticalKw: number;
}

export function resolveBaseMonthlyKwhV2(input: InputV2, invertBillFn?: (monthlyInr: number) => number): number {
  const c = input.consumption;
  if (c.mode === "MONTHLY_KWH") return c.monthlyKwh;
  if (c.mode === "KWH_12" && c.kwh12) return c.kwh12.reduce((a, b) => a + b, 0) / 12;
  if (c.mode === "METER_FILE" && c.interval) {
    let s = 0;
    for (let i = 0; i < c.interval.length; i++) s += c.interval[i];
    return s / 12;
  }
  if (c.mode === "MONTHLY_INR" && c.monthlyInr !== undefined && invertBillFn) return invertBillFn(c.monthlyInr);
  if (c.mode === "BILL_BRACKET" && invertBillFn) return invertBillFn(BRACKET_INR[c.bracket] ?? 3250);
  return PRESET_KWH[c.preset] ?? 300;
}

export function runIndiaLoadModelV2(params: {
  input: InputV2;
  cell: ClimateCell;
  pvStepKwh?: Float64Array;
  invertBillFn?: (monthlyInr: number) => number;
  shiftDeferrableToSolar?: boolean;
}): LoadModelV2Result {
  const { input, cell } = params;
  const c = input.consumption;
  const app = c.appliances;
  const total = new Float64Array(TOTAL_STEPS);
  const nonAc = new Float64Array(TOTAL_STEPS);
  const acArr = new Float64Array(TOTAL_STEPS);

  const avgMonthly = resolveBaseMonthlyKwhV2(input, params.invertBillFn);
  const billAnchored = ["MONTHLY_KWH", "MONTHLY_INR", "BILL_BRACKET", "KWH_12"].includes(c.mode);

  // Build 1.5T AC profile gated on monthly mean ambient > 25C
  const acPerKw = app.acType === "INVERTER" ? 1.05 : 1.55;
  const acShapeSum = AC_SHAPE_24.reduce((a, b) => a + b * 4, 0);
  let acAnnualKwh = 0;
  if (app.ac15t > 0) {
    let d0 = 0;
    for (let m = 0; m < 12; m++) {
      const mDays = MONTH_DAYS[m];
      const excessC = Math.max(0, cell.meanTemp[m] - 25);
      const hrsPerDay = excessC <= 0 ? 0 : (app.acDailyHrsSummer ?? Math.min(11, excessC * 0.95));
      const dayAcKwh = app.ac15t * acPerKw * hrsPerDay;
      const scale = dayAcKwh / acShapeSum;
      for (let d = 0; d < mDays; d++) {
        const base = (d0 + d) * STEPS_PER_DAY;
        for (let s = 0; s < STEPS_PER_DAY; s++) {
          const val = AC_SHAPE_24[s >> 2] * scale;
          acArr[base + s] = val;
          acAnnualKwh += val;
        }
      }
      d0 += mDays;
    }
  }

  if (c.mode === "METER_FILE" && c.interval && c.interval.length === TOTAL_STEPS) {
    for (let i = 0; i < TOTAL_STEPS; i++) {
      total[i] = c.interval[i];
      nonAc[i] = Math.max(0, c.interval[i] - acArr[i]);
    }
  } else {
    const mult = SEASONAL_MULT[cell.climateZone];
    const kwh12 = c.mode === "KWH_12" && c.kwh12 ? c.kwh12 : MONTH_DAYS.map((_, m) => avgMonthly * mult[m]);
    const rawTargetYear = kwh12.reduce((a, b) => a + b, 0);
    const baseShapeSum = BASE_SHAPE_24.reduce((a, b) => a + b * 4, 0);
    let d0 = 0;
    let baseSum = 0;
    for (let m = 0; m < 12; m++) {
      const mDays = MONTH_DAYS[m];
      const scale = (kwh12[m] / mDays) / baseShapeSum;
      for (let d = 0; d < mDays; d++) {
        const base = (d0 + d) * STEPS_PER_DAY;
        for (let s = 0; s < STEPS_PER_DAY; s++) {
          const v = BASE_SHAPE_24[s >> 2] * scale;
          nonAc[base + s] = v;
          baseSum += v;
        }
      }
      d0 += mDays;
    }
    if (billAnchored && acAnnualKwh > 0 && baseSum > 0) {
      // Combine base + AC and re-normalize to billed kWh to avoid double-counting
      const combinedYear = baseSum + acAnnualKwh;
      const norm = rawTargetYear / combinedYear;
      for (let i = 0; i < TOTAL_STEPS; i++) {
        nonAc[i] *= norm;
        acArr[i] *= norm;
        total[i] = nonAc[i] + acArr[i];
      }
      acAnnualKwh *= norm;
    } else {
      for (let i = 0; i < TOTAL_STEPS; i++) total[i] = nonAc[i] + acArr[i];
    }
  }

  // Deferrable daily load (optional real shift from 18:00-22:00 to 10:00-15:00 IST)
  if (params.shiftDeferrableToSolar && app.deferrableKwhDay > 0) {
    for (let d = 0; d < DAYS; d++) {
      const base = d * STEPS_PER_DAY;
      const perEveStep = app.deferrableKwhDay / 16;
      let shifted = 0;
      for (let s = 72; s < 88; s++) {
        const take = Math.min(nonAc[base + s] * 0.5, perEveStep);
        nonAc[base + s] -= take;
        total[base + s] -= take;
        shifted += take;
      }
      const perSolarStep = shifted / 20;
      for (let s = 40; s < 60; s++) {
        nonAc[base + s] += perSolarStep;
        total[base + s] += perSolarStep;
      }
    }
  }

  // EV discrete sessions
  const evAnnual = app.evKwhYr > 0 ? app.evKwhYr : app.ev4w * 2400 + app.ev2w * 450;
  if (evAnnual > 0) {
    const maxPerStep = app.evKw * STEP_H;
    const sessionKwh = app.ev4w > 0 || app.evKwhYr >= 1000 ? 28 : 3.5;
    const sessions = Math.min(DAYS, Math.max(12, Math.round(evAnnual / sessionKwh)));
    const perSession = evAnnual / sessions;
    const effWin = params.shiftDeferrableToSolar ? "SOLAR" : app.evWindow;
    const winStart = effWin === "EVENING" ? 72 : effWin === "SOLAR" ? 40 : effWin === "TOD" ? 44 : 88;
    for (let k = 0; k < sessions; k++) {
      const base = Math.floor((k * DAYS) / sessions) * STEPS_PER_DAY;
      let rem = perSession;
      for (let off = 0; off < STEPS_PER_DAY && rem > 1e-9; off++) {
        const s = (winStart + off) % STEPS_PER_DAY;
        const take = Math.min(rem, maxPerStep);
        nonAc[base + s] += take;
        total[base + s] += take;
        rem -= take;
      }
    }
  }

  // Geyser solar diverter (2 kW element)
  if ((app.geyserDiverter || params.shiftDeferrableToSolar) && app.geysers > 0 && params.pvStepKwh) {
    const cap = 2.0 * STEP_H;
    for (let d = 0; d < DAYS; d++) {
      let need = app.geysers * 2.0;
      const base = d * STEPS_PER_DAY;
      for (let s = 32; s < 68 && need > 1e-6; s++) {
        const surp = params.pvStepKwh[base + s] - total[base + s];
        if (surp > 0) {
          const take = Math.min(need, surp, cap);
          nonAc[base + s] += take;
          total[base + s] += take;
          need -= take;
        }
      }
    }
  }

  // Critical load split & runtime statistics
  const critFrac = Math.min(1, Math.max(0.1, c.outage.criticalPct / 100));
  const critical = new Float64Array(TOTAL_STEPS);
  let sumBaseCrit = 0, sumCrit = 0, sumEveCrit = 0, eveCount = 0;
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const bc = nonAc[i] * critFrac;
    const cr = bc + (app.acOnBackup ? acArr[i] : 0);
    critical[i] = cr;
    sumBaseCrit += bc;
    sumCrit += cr;
    const s = i % STEPS_PER_DAY;
    if (s >= 76 && s < 88) { sumEveCrit += cr; eveCount++; }
  }

  // Seeded outage mask
  const gridUp = new Uint8Array(TOTAL_STEPS);
  gridUp.fill(1);
  if (c.outage.hoursPerDay > 0) {
    const rng = mulberry32(c.outage.seed);
    const stepsPerDay = Math.min(STEPS_PER_DAY, Math.round(c.outage.hoursPerDay / STEP_H));
    for (let d = 0; d < DAYS; d++) {
      const base = d * STEPS_PER_DAY;
      const center = c.outage.bias === "EVENING" ? 76 : c.outage.bias === "DAY" ? 48 : Math.floor(rng() * 96);
      const jitter = Math.floor((rng() - 0.5) * 16);
      const start = ((center + jitter) % STEPS_PER_DAY + STEPS_PER_DAY) % STEPS_PER_DAY;
      for (let k = 0; k < stepsPerDay; k++) gridUp[base + ((start + k) % STEPS_PER_DAY)] = 0;
    }
  }

  const monthlyKwh = new Array<number>(12).fill(0);
  let d0 = 0;
  for (let m = 0; m < 12; m++) {
    const from = d0 * STEPS_PER_DAY;
    const to = (d0 + MONTH_DAYS[m]) * STEPS_PER_DAY;
    for (let i = from; i < to; i++) monthlyKwh[m] += total[i];
    d0 += MONTH_DAYS[m];
  }

  return {
    totalStepKwh: total,
    baseNonAcStepKwh: nonAc,
    acStepKwh: acArr,
    criticalStepKwh: critical,
    gridUp,
    monthlyKwh,
    acAnnualKwh,
    meanBaseCriticalKw: sumBaseCrit / (TOTAL_STEPS * STEP_H),
    meanCriticalKw: sumCrit / (TOTAL_STEPS * STEP_H),
    meanEveningCriticalKw: eveCount > 0 ? sumEveCrit / (eveCount * STEP_H) : sumCrit / (TOTAL_STEPS * STEP_H),
  };
}
