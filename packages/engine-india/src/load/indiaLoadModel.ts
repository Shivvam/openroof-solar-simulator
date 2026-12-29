import { DAYS, STEPS_PER_DAY, STEP_H, TOTAL_STEPS, MONTH_DAYS } from "../constants.js";
import type { Input } from "../contracts.js";
import type { DiscomPack } from "../contracts-extra.js";
import { invertBillToKwh } from "../billing/slabMath.js";

const BRACKET_INR: Record<string, number> = {
  LT1500: 1200,
  "1500_2500": 2000,
  "2500_4000": 3250,
  "4000_8000": 6000,
  GT8000: 10000,
};

const PRESET_KWH: Record<string, number> = {
  LOW_150: 150,
  AVG_300: 300,
  AC_600: 600,
  VILLA_1000: 1000,
  SME_1500: 1500,
};

// Typical Indian residential 24-hour shape: peaks 08-09, ~15:00, 21-23
const BASE_SHAPE_24 = [
  0.48, 0.42, 0.4, 0.38, 0.4, 0.5, 0.72, 1.05, 1.35, 1.0, 0.78, 0.72,
  0.75, 0.85, 1.15, 1.35, 1.1, 0.9, 0.95, 1.15, 1.35, 1.55, 1.4, 0.95,
];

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

export function resolveMonthlyKwh(input: Input, pack: DiscomPack): number {
  const c = input.consumption;
  const phase = input.connection.phase;
  if (c.mode === "MONTHLY_KWH" && c.monthlyKwh !== undefined) return c.monthlyKwh;
  if (c.mode === "KWH_12" && c.kwh12) return c.kwh12.reduce((a, b) => a + b, 0) / 12;
  if (c.mode === "METER_FILE" && c.interval) {
    let s = 0;
    for (let i = 0; i < c.interval.length; i++) s += c.interval[i];
    return s / 12;
  }
  if (c.mode === "MONTHLY_INR" && c.monthlyInr !== undefined) {
    return invertBillToKwh(c.monthlyInr, pack, phase);
  }
  if (c.mode === "BILL_BRACKET") {
    const inr = BRACKET_INR[c.bracket ?? "2500_4000"] ?? 3250;
    return invertBillToKwh(inr, pack, phase);
  }
  return PRESET_KWH[c.preset ?? "AVG_300"] ?? 300;
}

export interface LoadModelResult {
  totalStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
  evStepKwh: Float64Array;
  monthlyKwh: number[];
  evActiveStepFraction: number;
  evPeakKw: number;
}

export function runIndiaLoadModel(input: Input, pack: DiscomPack, pvStepKwh?: Float64Array): LoadModelResult {
  const c = input.consumption;
  const total = new Float64Array(TOTAL_STEPS);
  const ev = new Float64Array(TOTAL_STEPS);

  if (c.mode === "METER_FILE" && c.interval && c.interval.length === TOTAL_STEPS) {
    for (let i = 0; i < TOTAL_STEPS; i++) total[i] = c.interval[i];
  } else {
    const avgMonthly = resolveMonthlyKwh(input, pack);
    const kwh12 = c.mode === "KWH_12" && c.kwh12
      ? c.kwh12
      : MONTH_DAYS.map((_, m) => avgMonthly * (m >= 3 && m <= 5 ? 1.2 : m >= 10 || m <= 1 ? 0.85 : 0.98));

    let shapeSum = 0;
    for (let h = 0; h < 24; h++) shapeSum += BASE_SHAPE_24[h] * 4;
    let d0 = 0;
    for (let m = 0; m < 12; m++) {
      const mDays = MONTH_DAYS[m];
      const dayKwh = kwh12[m] / mDays;
      const scale = dayKwh / shapeSum;
      for (let d = 0; d < mDays; d++) {
        const base = (d0 + d) * STEPS_PER_DAY;
        for (let s = 0; s < STEPS_PER_DAY; s++) total[base + s] = BASE_SHAPE_24[s >> 2] * scale;
      }
      d0 += mDays;
    }
  }

  // Discrete EV charging sessions at charger kW
  const app = c.appliances;
  let evActiveSteps = 0;
  let evPeakKw = 0;
  if (app) {
    const evAnnual = app.evKwhYr > 0 ? app.evKwhYr : app.ev4w * 2400 + app.ev2w * 450;
    if (evAnnual > 0) {
      const evKw = app.evKw;
      const maxPerStep = evKw * STEP_H;
      const sessionKwh = app.ev4w > 0 || app.evKwhYr >= 1000 ? 28 : 3.5;
      const sessions = Math.min(DAYS, Math.max(12, Math.round(evAnnual / sessionKwh)));
      const perSession = evAnnual / sessions;
      const winStart = app.evWindow === "EVENING" ? 72 : app.evWindow === "SOLAR" ? 40 : app.evWindow === "TOD" ? 44 : 88;
      for (let k = 0; k < sessions; k++) {
        const day = Math.floor((k * DAYS) / sessions);
        const base = day * STEPS_PER_DAY;
        let rem = perSession;
        for (let off = 0; off < STEPS_PER_DAY && rem > 1e-9; off++) {
          const s = (winStart + off) % STEPS_PER_DAY;
          const take = Math.min(rem, maxPerStep);
          ev[base + s] += take;
          total[base + s] += take;
          evActiveSteps++;
          evPeakKw = Math.max(evPeakKw, ev[base + s] / STEP_H);
          rem -= take;
        }
      }
    }

    // Geyser solar diverter (2 kW element)
    if (app.geyserDiverter && app.geysers > 0 && pvStepKwh) {
      const cap = 2.0 * STEP_H;
      for (let d = 0; d < DAYS; d++) {
        let need = app.geysers * 2.0;
        const base = d * STEPS_PER_DAY;
        for (let s = 32; s < 68 && need > 1e-6; s++) {
          const surp = pvStepKwh[base + s] - total[base + s];
          if (surp > 0) {
            const take = Math.min(need, surp, cap);
            total[base + s] += take;
            need -= take;
          }
        }
      }
    }
  }

  // Critical vs non-critical split
  const out = c.outage;
  const critFrac = Math.min(1, Math.max(0.1, (out?.criticalPct ?? 45) / 100));
  const critical = new Float64Array(TOTAL_STEPS);
  for (let i = 0; i < TOTAL_STEPS; i++) critical[i] = total[i] * critFrac;

  // Seeded outage mask
  const gridUp = new Uint8Array(TOTAL_STEPS);
  gridUp.fill(1);
  const hrs = out?.hoursPerDay ?? 1;
  if (hrs > 0) {
    const rng = mulberry32(out?.seed ?? 1);
    const stepsPerDay = Math.min(STEPS_PER_DAY, Math.round(hrs / STEP_H));
    for (let d = 0; d < DAYS; d++) {
      const base = d * STEPS_PER_DAY;
      const bias = out?.bias ?? "EVENING";
      const center = bias === "EVENING" ? 76 : bias === "DAY" ? 48 : Math.floor(rng() * 96);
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
    criticalStepKwh: critical,
    gridUp,
    evStepKwh: ev,
    monthlyKwh,
    evActiveStepFraction: evActiveSteps / TOTAL_STEPS,
    evPeakKw,
  };
}
