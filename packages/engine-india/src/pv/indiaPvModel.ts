import { DAYS, MONTH_DAYS, STEPS_PER_DAY, STEP_H, TOTAL_STEPS } from "../constants.js";

export type CleaningCadence = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "SEASONAL";

const SOILING_LOSS: Record<CleaningCadence, number> = {
  WEEKLY: 0.02,
  BIWEEKLY: 0.04,
  MONTHLY: 0.08,
  SEASONAL: 0.2, // North India dry dust buildup (15-30%)
};

const FACING_FACTOR: Record<string, number> = {
  S: 1.0,
  SE: 0.96,
  SW: 0.96,
  EW: 0.89,
  FLAT: 0.92,
};

const DEFAULT_GHI = [4.3, 5.1, 5.9, 6.5, 6.7, 5.2, 3.8, 3.7, 4.6, 5.3, 4.7, 4.1];
const DEFAULT_TEMP = [18, 22, 28, 34, 38, 35, 29, 28, 28, 26, 22, 18];

export interface PvModelInput {
  kwp: number;
  monthGhi?: number[];
  monthTempC?: number[];
  climate?: string;
  cleaning?: CleaningCadence;
  shadePct?: number;
  wiringPct?: number;
  inverterEffPct?: number;
  facing?: string;
  tech?: "PERC" | "TOPCON" | "NTYPE";
  soilingOverridePct?: number;
}

export interface PvModelResult {
  idealStepKwh: Float64Array;
  stepKwh: Float64Array;
  irradianceWm2: Float32Array;
  tempC: Float32Array;
  monthKwh: number[];
  idealYearKwh: number;
  yearKwh: number;
  yieldPerKwp: number;
  pr: number;
  lossPct: {
    temperature: number;
    soiling: number;
    shading: number;
    wiring: number;
    inverter: number;
  };
}

/** Pure India PV model: 35,040 steps of 15 min, IST (no DST), monsoon dip, heat derate. */
export function runIndiaPvModel(inp: PvModelInput): PvModelResult {
  const kwp = Math.max(0, inp.kwp);
  const ghi = inp.monthGhi && inp.monthGhi.length === 12 ? inp.monthGhi : DEFAULT_GHI;
  const temps = inp.monthTempC && inp.monthTempC.length === 12 ? inp.monthTempC : DEFAULT_TEMP;
  const tempCoeff = inp.tech === "PERC" ? -0.0038 : -0.003; // TOPCON/NTYPE better heat coeff
  const facing = FACING_FACTOR[inp.facing ?? "S"] ?? 1.0;

  let soilingFrac = inp.soilingOverridePct !== undefined
    ? Math.min(0.4, Math.max(0, inp.soilingOverridePct / 100))
    : SOILING_LOSS[inp.cleaning ?? "BIWEEKLY"];
  if (inp.climate === "HOT_DRY" && inp.cleaning === "SEASONAL") soilingFrac = Math.max(soilingFrac, 0.24);
  const shadeFrac = Math.min(0.6, Math.max(0, (inp.shadePct ?? 5) / 100));
  const wiringFrac = Math.min(0.15, Math.max(0, (inp.wiringPct ?? 3) / 100));
  const invFrac = 1 - Math.min(0.99, Math.max(0.85, (inp.inverterEffPct ?? 96.5) / 100));

  const idealStepKwh = new Float64Array(TOTAL_STEPS);
  const stepKwh = new Float64Array(TOTAL_STEPS);
  const irradianceWm2 = new Float32Array(TOTAL_STEPS);
  const tempC = new Float32Array(TOTAL_STEPS);
  const monthKwh = new Array<number>(12).fill(0);

  let d0 = 0;
  let idealSum = 0;
  let tempWeightedSum = 0;
  let yearKwh = 0;

  // Constant non-temperature loss factor: retention is sizing-only and NOT applied here.
  const otherMult = (1 - soilingFrac) * (1 - shadeFrac) * (1 - wiringFrac) * (1 - invFrac);

  for (let m = 0; m < 12; m++) {
    const daysInM = MONTH_DAYS[m];
    const dailyGhi = ghi[m] * facing;
    const meanT = temps[m];
    const dayLen = 11.4 + 1.4 * Math.sin(((m - 2) * Math.PI) / 6);
    const rise = 12 - dayLen / 2;
    const set = 12 + dayLen / 2;

    // Normalize diurnal sine shape across 96 steps so integral equals 1.0
    const diurnal = new Float64Array(STEPS_PER_DAY);
    let dSum = 0;
    for (let s = 0; s < STEPS_PER_DAY; s++) {
      const hr = (s + 0.5) * STEP_H;
      if (hr > rise && hr < set) {
        const w = Math.pow(Math.sin((Math.PI * (hr - rise)) / dayLen), 1.35);
        diurnal[s] = w;
        dSum += w;
      }
    }

    for (let d = 0; d < daysInM; d++) {
      const dayIdx = d0 + d;
      const base = dayIdx * STEPS_PER_DAY;
      // Gentle deterministic cloud ripple inside month (stronger during monsoon Jun-Sep)
      const isMonsoon = m >= 5 && m <= 8;
      const cloudAmp = isMonsoon ? 0.22 : 0.06;
      const cloud = 1 + cloudAmp * Math.sin(dayIdx * 0.73 + 0.4) * 0.7 + cloudAmp * Math.cos(dayIdx * 1.61) * 0.3;
      const dayGhi = Math.max(0.5, dailyGhi * cloud);

      for (let s = 0; s < STEPS_PER_DAY; s++) {
        const idx = base + s;
        const hr = (s + 0.5) * STEP_H;
        const ambT = meanT + 8 * Math.sin((Math.PI * (hr - 9)) / 12); // peaks ~15:00 up to 48C+ in May
        tempC[idx] = ambT;
        const shape = dSum > 0 ? diurnal[s] / dSum : 0;
        const stepGhi = dayGhi * shape; // kWh/m2 per 15-min step
        const gWm2 = (stepGhi / STEP_H) * 1000;
        irradianceWm2[idx] = gWm2;

        const ideal = kwp * stepGhi;
        idealStepKwh[idx] = ideal;
        idealSum += ideal;

        const cellT = ambT + 0.03 * gWm2; // NOCT approximation
        const tempMult = Math.max(0.7, Math.min(1.04, 1 + tempCoeff * (cellT - 25)));
        tempWeightedSum += ideal * tempMult;

        const actual = ideal * tempMult * otherMult;
        stepKwh[idx] = actual;
        monthKwh[m] += actual;
        yearKwh += actual;
      }
    }
    d0 += daysInM;
  }

  const effTempMult = idealSum > 0 ? tempWeightedSum / idealSum : 1;
  const tempLoss = Math.max(0, (1 - effTempMult) * 100);
  const yieldPerKwp = kwp > 0 ? yearKwh / kwp : 0;
  const pr = idealSum > 0 ? yearKwh / idealSum : 0;

  return {
    idealStepKwh,
    stepKwh,
    irradianceWm2,
    tempC,
    monthKwh,
    idealYearKwh: idealSum,
    yearKwh,
    yieldPerKwp,
    pr,
    lossPct: {
      temperature: tempLoss,
      soiling: soilingFrac * 100,
      shading: shadeFrac * 100,
      wiring: wiringFrac * 100,
      inverter: invFrac * 100,
    },
  };
}
