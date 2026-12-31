import { STEPS_PER_DAY, STEP_H } from "../constants.js";
import { CONSTANTS_V2, type AcType, type BatteryCoupling, type TariffPackV2 } from "./contractsV2.js";

export interface DispatchV2Input {
  pv: Float64Array | number[];
  load: Float64Array | number[];
  criticalLoad?: Float64Array | number[];
  gridUp?: Uint8Array | number[];
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  batteryKwh: number;
  chemistry?: "LFP" | "LEAD";
  coupling?: BatteryCoupling;
  strategy?: "SELF" | "TOD" | "BACKUP" | "PEAK";
  reservePct?: number;
  initialSocPct?: number;
  invRatedAcKw?: number;
  invOffGridPeakKw?: number;
  maxBattChgKw?: number;
  maxBattDisKw?: number;
  todSlots?: TariffPackV2["todSlots"];
  ac15t?: number;
  acType?: AcType;
  acOnBackup?: boolean;
  meanBaseCriticalKw?: number;
  meanCriticalKw?: number;
  meanEveningCriticalKw?: number;
}

export interface DispatchV2Result {
  pvUsed: Float64Array;
  imp: Float64Array;
  exp: Float64Array;
  charge: Float64Array;
  discharge: Float64Array;
  loadServed: Float64Array;
  unserved: Float64Array;
  curtailed: Float64Array;
  socPct: Float32Array;
  inverterClippedKwh: number;
  warnings: string[];
  backupHours: {
    meanCritical: number;
    eveningPeakCritical: number;
    withOneInverterAc: number;
  };
  totals: {
    pv: number;
    imp: number;
    exp: number;
    charge: number;
    discharge: number;
    loadServed: number;
    unserved: number;
    curtailed: number;
    cycles: number;
    outageSteps: number;
    outageHoursServed: number;
    curtailedAny: boolean;
  };
}

function isTodPeakHour(hr: number, todSlots?: TariffPackV2["todSlots"]): boolean {
  if (!todSlots || todSlots.length === 0) return hr >= 18 && hr < 22;
  return todSlots.some((slot) => slot.mult > 1.0 && hr >= slot.startHr && hr < slot.endHr);
}

/**
 * Power-bounded v2 15-min battery & grid dispatch.
 * Energy balance invariant EVERY step: pvUsed + imp + discharge === loadServed + charge + exp.
 */
export function runIndiaDispatchV2(inp: DispatchV2Input): DispatchV2Result {
  const n = inp.load.length;
  const spec = CONSTANTS_V2.battery[inp.chemistry ?? "LFP"];
  const cap = inp.topology === "ON_GRID" ? 0 : Math.max(0, inp.batteryKwh);
  const effDis = Math.sqrt(spec.rtePct / 100);
  const effChg = inp.coupling === "AC_RETROFIT" ? effDis * 0.96 : effDis;
  const dodFloor = Math.max(0, 100 - spec.dodPct);
  const gridFloorPct = Math.max(dodFloor, inp.reservePct ?? 20);
  const minGridSoc = (gridFloorPct / 100) * cap;
  const minOutageSoc = (dodFloor / 100) * cap;

  const chgKwCap = Math.min(cap * spec.chargeC, inp.maxBattChgKw ?? Infinity);
  const disKwCap = Math.min(cap * spec.dischargeC, inp.maxBattDisKw ?? Infinity);
  const maxChargeStep = chgKwCap * STEP_H;
  const maxDischargeStep = disKwCap * STEP_H;
  const ratedAcStep = inp.invRatedAcKw ? inp.invRatedAcKw * STEP_H : Infinity;
  const strategy = inp.strategy ?? "SELF";

  let soc = cap > 0 ? Math.min(cap, Math.max(minOutageSoc, ((inp.initialSocPct ?? gridFloorPct) / 100) * cap)) : 0;
  const pvUsed = new Float64Array(n);
  const imp = new Float64Array(n);
  const exp = new Float64Array(n);
  const charge = new Float64Array(n);
  const discharge = new Float64Array(n);
  const loadServed = new Float64Array(n);
  const unserved = new Float64Array(n);
  const curtailed = new Float64Array(n);
  const socPct = new Float32Array(n);

  let tPv = 0, tImp = 0, tExp = 0, tChg = 0, tDis = 0, tServed = 0, tUns = 0, tCurt = 0;
  let outageSteps = 0, outageServedSteps = 0, inverterClippedKwh = 0;

  for (let i = 0; i < n; i++) {
    const gUp = inp.topology === "OFF_GRID" ? 0 : (inp.gridUp ? inp.gridUp[i] : 1);
    const l = inp.load[i];
    const crit = inp.criticalLoad ? Math.min(l, inp.criticalLoad[i]) : l;
    const rawPv = inp.pv[i];
    const todHr = Math.floor((i % STEPS_PER_DAY) / 4);
    const isPeak = isTodPeakHour(todHr, inp.todSlots);

    if (gUp === 0) {
      outageSteps++;
      if (inp.topology === "ON_GRID") {
        pvUsed[i] = 0; curtailed[i] = rawPv; unserved[i] = l;
        tCurt += rawPv; tUns += l; socPct[i] = 0;
        continue;
      }
      const cappedCrit = Math.min(crit, ratedAcStep);
      if (crit > ratedAcStep) inverterClippedKwh += crit - ratedAcStep;

      const direct = Math.min(cappedCrit, rawPv);
      let surp = rawPv - direct;
      let need = cappedCrit - direct;
      let chg = 0, dis = 0;

      if (cap > 0 && surp > 0) {
        const room = (cap - soc) / effChg;
        chg = Math.min(surp, room, maxChargeStep);
        soc += chg * effChg;
        surp -= chg;
      }
      if (cap > 0 && need > 0) {
        const avail = Math.max(0, (soc - minOutageSoc) * effDis);
        dis = Math.min(need, avail, maxDischargeStep);
        soc -= dis / effDis;
        need -= dis;
      }
      const served = direct + dis;
      if (served >= crit - 1e-6) outageServedSteps++;
      pvUsed[i] = direct + chg; curtailed[i] = surp; charge[i] = chg; discharge[i] = dis;
      loadServed[i] = served; unserved[i] = Math.max(0, l - served);
      tPv += pvUsed[i]; tChg += chg; tDis += dis; tServed += served; tUns += unserved[i]; tCurt += surp;
      socPct[i] = cap > 0 ? (soc / cap) * 100 : 0;
      continue;
    }

    // Grid up
    const direct = Math.min(l, rawPv);
    let surp = rawPv - direct;
    let deficit = l - direct;
    let chg = 0, dis = 0;

    if (cap > 0 && surp > 0) {
      const room = (cap - soc) / effChg;
      chg = Math.min(surp, room, maxChargeStep);
      soc += chg * effChg;
      surp -= chg;
    }
    const allowDis = cap > 0 && deficit > 0 && chg === 0 &&
      (strategy === "SELF" || (strategy === "TOD" && isPeak) || (strategy === "PEAK" && deficit > 0.75));
    if (allowDis) {
      const avail = Math.max(0, (soc - minGridSoc) * effDis);
      dis = Math.min(deficit, avail, maxDischargeStep);
      soc -= dis / effDis;
      deficit -= dis;
    }
    pvUsed[i] = rawPv; charge[i] = chg; discharge[i] = dis; exp[i] = surp; imp[i] = deficit; loadServed[i] = l;
    tPv += rawPv; tChg += chg; tDis += dis; tExp += surp; tImp += deficit; tServed += l;
    socPct[i] = cap > 0 ? (soc / cap) * 100 : 0;
  }

  const warnings: string[] = [];
  if (inverterClippedKwh > 1e-6) warnings.push("INVERTER_CONTINUOUS_OVERLOAD");
  if (inp.topology !== "ON_GRID" && inp.acOnBackup && inp.acType === "FIXED_SPEED" && (inp.ac15t ?? 0) > 0 && inp.invOffGridPeakKw) {
    const surgeKw = (inp.meanBaseCriticalKw ?? 0.5) + 5.0 * (inp.ac15t ?? 1);
    if (surgeKw > inp.invOffGridPeakKw) warnings.push("INVERTER_SURGE_OVERLOAD");
  }

  const usableAcKwh = cap * (spec.dodPct / 100) * effDis;
  const meanBase = Math.max(0.15, inp.meanBaseCriticalKw ?? 0.35);
  const meanCrit = Math.max(0.15, inp.meanCriticalKw ?? 0.35);
  const meanEve = Math.max(0.15, inp.meanEveningCriticalKw ?? meanCrit);
  const r1 = (v: number) => Math.round(v * 10) / 10;

  const usable = cap * (spec.dodPct / 100);
  return {
    pvUsed, imp, exp, charge, discharge, loadServed, unserved, curtailed, socPct,
    inverterClippedKwh,
    warnings,
    backupHours: {
      meanCritical: cap > 0 ? r1(usableAcKwh / meanCrit) : 0,
      eveningPeakCritical: cap > 0 ? r1(usableAcKwh / meanEve) : 0,
      withOneInverterAc: cap > 0 ? r1(usableAcKwh / (meanBase + 1.1)) : 0,
    },
    totals: {
      pv: tPv, imp: tImp, exp: tExp, charge: tChg, discharge: tDis,
      loadServed: tServed, unserved: tUns, curtailed: tCurt,
      cycles: usable > 0 ? tDis / usable : 0,
      outageSteps, outageHoursServed: outageServedSteps * STEP_H,
      curtailedAny: tCurt > 1e-6,
    },
  };
}
