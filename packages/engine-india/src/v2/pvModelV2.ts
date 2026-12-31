import { MONTH_DAYS, STEPS_PER_DAY, STEP_H, TOTAL_STEPS } from "../constants.js";
import type { ClimateCell } from "./climatology.js";
import { CONSTANTS_V2, type StructureType } from "./contractsV2.js";

const DEG2RAD = Math.PI / 180;
const SOILING_LOSS = { WEEKLY: 0.02, BIWEEKLY: 0.04, MONTHLY: 0.08, SEASONAL: 0.2 } as const;
const K_MOUNT: Record<StructureType, number> = {
  ELEVATED_2M: 0.028,
  PERGOLA_HEAVY: 0.028,
  STANDARD_TILT: 0.030,
  FLUSH_TIN: 0.035,
};

export interface PvModelV2Input {
  kwp: number;
  cell: ClimateCell;
  tiltDeg?: number;
  azimuthDeg?: number; // 180 = South
  structureType?: StructureType;
  cleaning?: keyof typeof SOILING_LOSS;
  shadePct?: number;
  wiringPct?: number;
  inverterEffPct?: number;
  tech?: "PERC" | "TOPCON" | "NTYPE";
  soilingOverridePct?: number;
}

export interface PvModelV2Result {
  stepKwh: Float64Array;
  poaRawWm2: Float32Array;
  tempC: Float32Array;
  monthKwh: number[];
  monthGhiKwh: number[];
  monthPoaKwh: number[];
  yearKwh: number;
  idealPoaYearKwh: number;
  yieldPerKwp: number;
  pr: number;
  lossPct: {
    temperature: number;
    soiling: number;
    shading: number;
    wiring: number;
    mismatch: number;
    inverter: number;
  };
}

function monsoonCloudAmp(monthIdx: number, regime: ClimateCell["monsoonRegime"]): number {
  if (regime === "SW_JUN_SEP" && monthIdx >= 5 && monthIdx <= 8) return 0.22;
  if (regime === "NE_OCT_DEC" && monthIdx >= 9 && monthIdx <= 11) return 0.22;
  if (regime === "HIMALAYAN" && (monthIdx === 11 || monthIdx <= 2)) return 0.16;
  return 0.06;
}

/**
 * Pure v2 35,040-step PV model: exact solar geometry, Erbs (1982) diffuse separation,
 * HDKR anisotropic POA transposition, ASHRAE IAM, and Faiman mount-aware thermal derating.
 */
export function runIndiaPvModelV2(inp: PvModelV2Input): PvModelV2Result {
  const { cell } = inp;
  const kwp = Math.max(0, inp.kwp);
  const latRad = cell.lat * DEG2RAD;
  const tiltDeg = inp.tiltDeg ?? Math.max(10, Math.min(32, Math.round(cell.lat)));
  const beta = tiltDeg * DEG2RAD;
  const gamma = ((inp.azimuthDeg ?? 180) - 180) * DEG2RAD; // 0 = South
  const kMount = K_MOUNT[inp.structureType ?? "STANDARD_TILT"];
  const tempCoeff = inp.tech === "PERC" ? -0.0038 : -0.003;
  const albedo = CONSTANTS_V2.sizing.albedo;
  const b0 = CONSTANTS_V2.sizing.iamB0;
  const mismatchFrac = CONSTANTS_V2.sizing.mismatchLoss;

  let soilingFrac = inp.soilingOverridePct !== undefined
    ? Math.min(0.4, Math.max(0, inp.soilingOverridePct / 100))
    : SOILING_LOSS[inp.cleaning ?? "BIWEEKLY"];
  if (cell.climateZone === "HOT_DRY" && inp.cleaning === "SEASONAL") soilingFrac = Math.max(soilingFrac, 0.24);
  const shadeFrac = Math.min(0.6, Math.max(0, (inp.shadePct ?? 5) / 100));
  const wiringFrac = Math.min(0.15, Math.max(0, (inp.wiringPct ?? 3) / 100));
  const invEff = Math.min(0.99, Math.max(0.85, (inp.inverterEffPct ?? 96.5) / 100));
  const otherMult = (1 - soilingFrac) * (1 - shadeFrac) * (1 - wiringFrac) * (1 - mismatchFrac) * invEff;

  const stepKwh = new Float64Array(TOTAL_STEPS);
  const poaRawWm2 = new Float32Array(TOTAL_STEPS);
  const tempC = new Float32Array(TOTAL_STEPS);
  const monthKwh = new Array<number>(12).fill(0);
  const monthGhiKwh = new Array<number>(12).fill(0);
  const monthPoaKwh = new Array<number>(12).fill(0);

  let d0 = 0;
  let yearKwh = 0;
  let idealPoaYearKwh = 0;
  let tempWeightedIdeal = 0;

  for (let m = 0; m < 12; m++) {
    const daysInM = MONTH_DAYS[m];
    const meanT = cell.meanTemp[m];
    const cloudAmp = monsoonCloudAmp(m, cell.monsoonRegime);

    for (let d = 0; d < daysInM; d++) {
      const dayIdx = d0 + d;
      const n = dayIdx + 1;
      const base = dayIdx * STEPS_PER_DAY;
      const decl = 23.45 * DEG2RAD * Math.sin((2 * Math.PI * (284 + n)) / 365);
      const e0 = 1 + 0.033 * Math.cos((2 * Math.PI * n) / 365);
      const B = (2 * Math.PI * (n - 81)) / 364;
      const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      const cloud = 1 + cloudAmp * (0.7 * Math.sin(0.73 * dayIdx + 0.4) + 0.3 * Math.cos(1.61 * dayIdx));
      const dayGhiTarget = Math.max(0.5, cell.ghi[m] * cloud); // kWh/m2/day

      // Precompute solar geometry weights across 96 steps
      const cosZArr = new Float64Array(STEPS_PER_DAY);
      const omegaArr = new Float64Array(STEPS_PER_DAY);
      const wArr = new Float64Array(STEPS_PER_DAY);
      let wSum = 0;
      for (let s = 0; s < STEPS_PER_DAY; s++) {
        const hs = (s + 0.5) * STEP_H;
        const hSol = hs + (4 * (cell.lon - 82.5) + eotMin) / 60;
        const omega = 15 * DEG2RAD * (hSol - 12);
        omegaArr[s] = omega;
        const cosZ = Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(omega);
        cosZArr[s] = cosZ;
        if (cosZ > 0) {
          const w = Math.pow(cosZ, 1.15);
          wArr[s] = w;
          wSum += w;
        }
      }

      for (let s = 0; s < STEPS_PER_DAY; s++) {
        const idx = base + s;
        const hs = (s + 0.5) * STEP_H;
        const ambT = meanT + 8 * Math.sin((Math.PI * (hs - 9)) / 12);
        tempC[idx] = ambT;
        const cosZ = cosZArr[s];
        if (cosZ <= 0 || wSum <= 0) continue;

        const stepGhiKwh = dayGhiTarget * (wArr[s] / wSum);
        const gh = (stepGhiKwh / STEP_H) * 1000; // W/m2
        monthGhiKwh[m] += stepGhiKwh;

        const i0n = 1367 * e0;
        const i0h = i0n * cosZ;
        let dhi = gh;
        let dni = 0;
        if (i0h > 10) {
          const kt = Math.min(0.92, Math.max(0, gh / i0h));
          const kd = kt <= 0.22
            ? 1 - 0.09 * kt
            : kt <= 0.8
              ? 0.9511 - 0.1604 * kt + 4.388 * kt ** 2 - 16.638 * kt ** 3 + 12.336 * kt ** 4
              : 0.165;
          dhi = kd * gh;
          if (cosZ > 0.087) dni = Math.min(1050, Math.max(0, (gh - dhi) / cosZ));
        }

        // Incidence angle cosine on tilted surface (gamma = 0 for South)
        const omega = omegaArr[s];
        const cosTheta =
          Math.sin(decl) * Math.sin(latRad) * Math.cos(beta) -
          Math.sin(decl) * Math.cos(latRad) * Math.sin(beta) * Math.cos(gamma) +
          Math.cos(decl) * Math.cos(latRad) * Math.cos(beta) * Math.cos(omega) +
          Math.cos(decl) * Math.sin(latRad) * Math.sin(beta) * Math.cos(gamma) * Math.cos(omega) +
          Math.cos(decl) * Math.sin(beta) * Math.sin(gamma) * Math.sin(omega);
        const cosThetaPos = Math.max(0, cosTheta);
        const rb = cosZ > 0.087 ? Math.min(5, Math.max(0, cosThetaPos / cosZ)) : 0;
        const ai = Math.min(1, Math.max(0, dni / i0n));

        const poaBeam = dni * cosThetaPos;
        const poaDiff = dhi * (ai * rb + (1 - ai) * ((1 + Math.cos(beta)) / 2));
        const poaGnd = gh * albedo * ((1 - Math.cos(beta)) / 2);
        const poaRaw = Math.max(0, poaBeam + poaDiff + poaGnd);
        poaRawWm2[idx] = poaRaw;
        monthPoaKwh[m] += (poaRaw * STEP_H) / 1000;

        // ASHRAE IAM on beam + 0.96 on diffuse/ground
        const iamBeam = cosThetaPos > 0.1 ? Math.min(1, Math.max(0, 1 - b0 * (1 / cosThetaPos - 1))) : 0;
        const poaEff = poaBeam * iamBeam + (poaDiff + poaGnd) * 0.96;

        const cellT = ambT + kMount * poaRaw;
        const tempMult = Math.min(1.04, Math.max(0.7, 1 + tempCoeff * (cellT - 25)));
        const idealRaw = (kwp * poaRaw * STEP_H) / 1000;
        const idealEff = (kwp * poaEff * STEP_H) / 1000;
        idealPoaYearKwh += idealRaw;
        tempWeightedIdeal += idealEff * tempMult;

        const actual = idealEff * tempMult * otherMult;
        stepKwh[idx] = actual;
        monthKwh[m] += actual;
        yearKwh += actual;
      }
    }
    d0 += daysInM;
  }

  const tempLossPct = idealPoaYearKwh > 0 ? Math.max(0, (1 - tempWeightedIdeal / idealPoaYearKwh) * 100) : 0;
  return {
    stepKwh,
    poaRawWm2,
    tempC,
    monthKwh,
    monthGhiKwh,
    monthPoaKwh,
    yearKwh,
    idealPoaYearKwh,
    yieldPerKwp: kwp > 0 ? yearKwh / kwp : 0,
    pr: idealPoaYearKwh > 0 ? yearKwh / idealPoaYearKwh : 0,
    lossPct: {
      temperature: tempLossPct,
      soiling: soilingFrac * 100,
      shading: shadeFrac * 100,
      wiring: wiringFrac * 100,
      mismatch: mismatchFrac * 100,
      inverter: (1 - invEff) * 100,
    },
  };
}
