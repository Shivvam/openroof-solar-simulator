import { CONSTANTS, STEPS_PER_DAY, STEP_H } from "../constants.js";

export type Topology = "ON_GRID" | "HYBRID" | "OFF_GRID";
export type Chemistry = "LFP" | "LEAD";
export type Strategy = "SELF" | "TOD" | "BACKUP" | "PEAK";

export interface DispatchInput {
  pv: Float64Array | number[];
  load: Float64Array | number[];
  criticalLoad?: Float64Array | number[];
  gridUp?: Uint8Array | number[];
  topology: Topology;
  batteryKwh: number;
  chemistry?: Chemistry;
  strategy?: Strategy;
  reservePct?: number;
  initialSocPct?: number;
  inverterKw?: number;
  peakHours?: boolean[];
}

export interface DispatchResult {
  pvUsed: Float64Array;
  imp: Float64Array;
  exp: Float64Array;
  charge: Float64Array;
  discharge: Float64Array;
  loadServed: Float64Array;
  unserved: Float64Array;
  curtailed: Float64Array;
  socPct: Float32Array;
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

/**
 * Pure 15-min battery & grid dispatch with islanding, curtailment, reserve vs outage DoD.
 * Balance invariant every step: pvUsed + imp + discharge = loadServed + charge + exp.
 */
export function runIndiaDispatch(inp: DispatchInput): DispatchResult {
  const n = inp.load.length;
  const spec = CONSTANTS.battery[inp.chemistry ?? "LFP"];
  const cap = inp.topology === "ON_GRID" ? 0 : Math.max(0, inp.batteryKwh);
  const eff = Math.sqrt(spec.rtePct / 100);
  const dodFloor = Math.max(0, 100 - spec.dodPct);
  const gridFloorPct = Math.max(dodFloor, inp.reservePct ?? 20);
  const minGridSoc = (gridFloorPct / 100) * cap;
  const minOutageSoc = (dodFloor / 100) * cap;
  const maxChargeStep = cap * spec.chargeC * STEP_H;
  const maxDischargeStep = cap * spec.dischargeC * STEP_H;
  const invStep = inp.inverterKw ? inp.inverterKw * STEP_H : Infinity;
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
  let outageSteps = 0, outageServedSteps = 0;

  for (let i = 0; i < n; i++) {
    const gUp = inp.topology === "OFF_GRID" ? 0 : (inp.gridUp ? inp.gridUp[i] : 1);
    const l = inp.load[i];
    const crit = inp.criticalLoad ? Math.min(l, inp.criticalLoad[i]) : l;
    const rawPv = inp.pv[i];
    const todHr = Math.floor((i % STEPS_PER_DAY) / 4);
    const isPeak = inp.peakHours ? !!inp.peakHours[i] : todHr >= 18 && todHr < 22;

    if (gUp === 0) {
      outageSteps++;
      if (inp.topology === "ON_GRID") {
        // Anti-islanding shutdown: PV=0, load unserved, all PV curtailed
        pvUsed[i] = 0;
        curtailed[i] = rawPv;
        unserved[i] = l;
        tCurt += rawPv;
        tUns += l;
        socPct[i] = 0;
        continue;
      }

      // HYBRID / OFF_GRID outage: serve critical load, charge from surplus, curtail excess
      const direct = Math.min(crit, rawPv);
      let surp = rawPv - direct;
      let need = crit - direct;
      let chg = 0;
      let dis = 0;

      if (cap > 0 && surp > 0) {
        const room = (cap - soc) / eff;
        chg = Math.min(surp, room, maxChargeStep);
        soc += chg * eff;
        surp -= chg;
      }
      if (cap > 0 && need > 0) {
        const avail = Math.max(0, (soc - minOutageSoc) * eff);
        dis = Math.min(need, avail, maxDischargeStep, invStep);
        soc -= dis / eff;
        need -= dis;
      }

      const served = direct + dis;
      if (served >= crit - 1e-6) outageServedSteps++;
      pvUsed[i] = direct + chg;
      curtailed[i] = surp;
      charge[i] = chg;
      discharge[i] = dis;
      loadServed[i] = served;
      unserved[i] = Math.max(0, l - served);
      tPv += pvUsed[i]; tChg += chg; tDis += dis; tServed += served; tUns += unserved[i]; tCurt += surp;
      socPct[i] = cap > 0 ? (soc / cap) * 100 : 0;
      continue;
    }

    // Grid up
    const direct = Math.min(l, rawPv);
    let surp = rawPv - direct;
    let deficit = l - direct;
    let chg = 0;
    let dis = 0;

    if (cap > 0 && surp > 0) {
      const room = (cap - soc) / eff;
      chg = Math.min(surp, room, maxChargeStep);
      soc += chg * eff;
      surp -= chg;
    }

    const allowDischarge =
      cap > 0 && deficit > 0 && chg === 0 &&
      (strategy === "SELF" || (strategy === "TOD" && isPeak) || (strategy === "PEAK" && deficit > 0.75 * STEP_H * 4));

    if (allowDischarge) {
      const avail = Math.max(0, (soc - minGridSoc) * eff);
      dis = Math.min(deficit, avail, maxDischargeStep, invStep);
      soc -= dis / eff;
      deficit -= dis;
    }

    pvUsed[i] = rawPv;
    charge[i] = chg;
    discharge[i] = dis;
    exp[i] = surp;
    imp[i] = deficit;
    loadServed[i] = l;
    tPv += rawPv; tChg += chg; tDis += dis; tExp += surp; tImp += deficit; tServed += l;
    socPct[i] = cap > 0 ? (soc / cap) * 100 : 0;
  }

  const usable = cap * (spec.dodPct / 100);
  const cycles = usable > 0 ? tDis / usable : 0;

  return {
    pvUsed, imp, exp, charge, discharge, loadServed, unserved, curtailed, socPct,
    totals: {
      pv: tPv, imp: tImp, exp: tExp, charge: tChg, discharge: tDis,
      loadServed: tServed, unserved: tUns, curtailed: tCurt,
      cycles, outageSteps, outageHoursServed: outageServedSteps * STEP_H,
      curtailedAny: tCurt > 1e-6,
    },
  };
}
