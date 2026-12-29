import { MONTH_DAYS, STEPS_PER_DAY, STEP_H } from "../constants.js";
import type { Input, Output } from "../contracts.js";
import type { DiscomPack, Pincode } from "../contracts-extra.js";
import { runIndiaPvModel } from "../pv/indiaPvModel.js";
import { runIndiaLoadModel, resolveMonthlyKwh } from "../load/indiaLoadModel.js";
import { runIndiaDispatch } from "../battery/indiaBatteryDispatch.js";
import { sizeIndiaArray } from "../sizing/indiaArraySizer.js";
import { calcAnnualBill } from "../billing/indiaBillingEngine.js";
import { runIndiaCashflow } from "../finance/indiaCashflowEngine.js";
import {
  sweepBatteries,
  compareIndiaScenarios,
  compareTwoSetups,
  type BatterySweepRow,
  type ScenarioComparison,
} from "../compare/compareIndiaScenarios.js";
import {
  buildIndiaProposal,
  planStrings,
  renderLayoutSvg,
  renderSldSvg,
} from "./indiaProposalEngine.js";

export interface HourPoint {
  h: number;
  pvKw: number;
  loadKw: number;
  impKw: number;
  expKw: number;
  socPct: number;
}

export interface RichSimulationResult {
  output: Output;
  seasons: {
    summer: { label: string; day: number; points: HourPoint[] };
    monsoon: { label: string; day: number; points: HourPoint[] };
    winter: { label: string; day: number; points: HourPoint[] };
  };
  batterySweep: BatterySweepRow[];
  scenarios: ScenarioComparison[];
  compare: ReturnType<typeof compareTwoSetups>;
  setupB: { kwp: number; kwh: number; topology: "ON_GRID" | "HYBRID" | "OFF_GRID"; netCapex: number; annualSaving: number };
  yearlyCashflow: Array<{ year: number; annualSaving: number; cumulative: number }>;
  billBaseTotal: number;
  billSolarTotal: number;
  sldSvg: string;
  layoutSvg: string;
  deemedApproved: boolean;
}

function monthlySum(arr: Float64Array): number[] {
  const out = new Array<number>(12).fill(0);
  let d0 = 0;
  for (let m = 0; m < 12; m++) {
    const from = d0 * STEPS_PER_DAY;
    const to = (d0 + MONTH_DAYS[m]) * STEPS_PER_DAY;
    for (let i = from; i < to; i++) out[m] += arr[i];
    d0 += MONTH_DAYS[m];
  }
  return out;
}

function extractDayHours(
  dayIdx: number,
  pv: Float64Array,
  load: Float64Array,
  imp: Float64Array,
  exp: Float64Array,
  soc: Float32Array,
): HourPoint[] {
  const base = dayIdx * STEPS_PER_DAY;
  const pts: HourPoint[] = [];
  for (let h = 0; h < 24; h++) {
    let p = 0, l = 0, im = 0, ex = 0, sc = 0;
    for (let q = 0; q < 4; q++) {
      const idx = base + h * 4 + q;
      p += pv[idx];
      l += load[idx];
      im += imp[idx];
      ex += exp[idx];
      sc += soc[idx];
    }
    pts.push({
      h,
      pvKw: Number((p / (4 * STEP_H)).toFixed(2)),
      loadKw: Number((l / (4 * STEP_H)).toFixed(2)),
      impKw: Number((im / (4 * STEP_H)).toFixed(2)),
      expKw: Number((ex / (4 * STEP_H)).toFixed(2)),
      socPct: Number((sc / 4).toFixed(1)),
    });
  }
  return pts;
}

export function runRichSimulation(params: {
  input: Input;
  pack: DiscomPack;
  pincode: Pincode;
  baseUrl?: string;
}): RichSimulationResult {
  const { input, pack, pincode } = params;
  const output = buildIndiaProposal(params);
  const monthlyKwh = resolveMonthlyKwh(input, pack);
  const sz = sizeIndiaArray({
    mode: input.solar.sizing,
    monthlyKwh,
    offsetPct: input.solar.offsetPct,
    psh: pincode.sunHours ?? 5,
    kwp: input.solar.kwp,
    panels: input.solar.panels,
    panelW: input.solar.panelW,
    roofMult: input.solar.roofMult,
  });
  const pv = runIndiaPvModel({
    kwp: sz.kwp, monthGhi: pincode.monthGhi, monthTempC: pincode.monthTempC,
    climate: pincode.climate, cleaning: input.solar.cleaning,
    shadePct: input.solar.shadePct, wiringPct: input.solar.wiringPct,
    facing: input.solar.facing, tech: input.solar.tech,
  });
  const ld = runIndiaLoadModel(input, pack, pv.stepKwh);
  const batKwh = input.solar.topology === "ON_GRID" ? 0 : (input.battery.kwh ?? 5.12);
  const disp = runIndiaDispatch({
    pv: pv.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: input.solar.topology, batteryKwh: batKwh,
    chemistry: input.battery.chemistry, strategy: input.battery.strategy, reservePct: input.battery.reservePct,
  });
  const baseDisp = runIndiaDispatch({
    pv: new Float64Array(pv.stepKwh.length), load: ld.totalStepKwh,
    criticalLoad: ld.criticalStepKwh, gridUp: ld.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });

  const billBase = calcAnnualBill({ pack, phase: input.connection.phase, monthImp: monthlySum(baseDisp.imp), monthExp: monthlySum(baseDisp.exp) });
  const billSolar = calcAnnualBill({ pack, phase: input.connection.phase, monthImp: monthlySum(disp.imp), monthExp: monthlySum(disp.exp), monthGen: pv.monthKwh });
  const annualSaving = Math.max(0, billBase.totalInr - billSolar.totalInr);

  const batterySweep = sweepBatteries({ input, pack, pvStepKwh: pv.stepKwh, loadStepKwh: ld.totalStepKwh, criticalStepKwh: ld.criticalStepKwh, gridUp: ld.gridUp });
  const scenarios = compareIndiaScenarios({ input, pack, pvStepKwh: pv.stepKwh, loadStepKwh: ld.totalStepKwh, criticalStepKwh: ld.criticalStepKwh, gridUp: ld.gridUp });

  const bCfg = input.setupB ?? { kwp: 5, kwh: 5.12, topology: "HYBRID" as const };
  const pvB = runIndiaPvModel({
    kwp: bCfg.kwp, monthGhi: pincode.monthGhi, monthTempC: pincode.monthTempC,
    climate: pincode.climate, cleaning: input.solar.cleaning,
    shadePct: input.solar.shadePct, wiringPct: input.solar.wiringPct,
    facing: input.solar.facing, tech: input.solar.tech,
  });
  const dispB = runIndiaDispatch({
    pv: pvB.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: bCfg.topology, batteryKwh: bCfg.kwh,
    chemistry: input.battery.chemistry, strategy: input.battery.strategy, reservePct: input.battery.reservePct,
  });
  const billB = calcAnnualBill({ pack, phase: input.connection.phase, monthImp: monthlySum(dispB.imp), monthExp: monthlySum(dispB.exp), monthGen: pvB.monthKwh });
  const saveB = Math.max(0, billBase.totalInr - billB.totalInr);
  const avgRate = baseDisp.totals.imp > 0 ? billBase.totalInr / baseDisp.totals.imp : 7;
  const cfB = runIndiaCashflow({
    input: { ...input, solar: { ...input.solar, topology: bCfg.topology, quotePreGst: undefined, quoteGross: undefined } },
    pack, kwp: bCfg.kwp, yearKwh: pvB.yearKwh, annualSavingY1: saveB, discomAvgRate: avgRate,
    batteryAddInr: bCfg.kwh > 0 ? 95000 * (bCfg.kwh / 5.12) : 0, capexMult: pincode.capexMult,
  });
  const compare = compareTwoSetups(
    { kwp: sz.kwp, kwh: batKwh, annualSaving, netCapex: output.money.capex.net },
    { kwp: bCfg.kwp, kwh: bCfg.kwh, annualSaving: saveB, netCapex: Math.round(cfB.netCapex) },
  );

  const deg = input.finance.degradationPct / 100;
  const esc = input.finance.tariffEscPct / 100;
  const yearlyCashflow: Array<{ year: number; annualSaving: number; cumulative: number }> = [];
  let cum = -output.money.capex.net;
  for (let y = 1; y <= input.finance.years; y++) {
    const s = Math.round(annualSaving * Math.pow(1 - deg, y - 1) * Math.pow(1 + esc, y - 1));
    cum += s;
    yearlyCashflow.push({ year: y, annualSaving: s, cumulative: Math.round(cum) });
  }

  const sp = planStrings(sz.panels, sz.panelW, sz.kwp);
  return {
    output,
    seasons: {
      summer: { label: "Apr–May Peak (May 15)", day: 134, points: extractDayHours(134, disp.pvUsed, disp.loadServed, disp.imp, disp.exp, disp.socPct) },
      monsoon: { label: "Jul–Aug Monsoon (Jul 20)", day: 200, points: extractDayHours(200, disp.pvUsed, disp.loadServed, disp.imp, disp.exp, disp.socPct) },
      winter: { label: "Dec–Jan Winter (Dec 20)", day: 353, points: extractDayHours(353, disp.pvUsed, disp.loadServed, disp.imp, disp.exp, disp.socPct) },
    },
    batterySweep,
    scenarios,
    compare,
    setupB: { kwp: bCfg.kwp, kwh: bCfg.kwh, topology: bCfg.topology, netCapex: Math.round(cfB.netCapex), annualSaving: Math.round(saveB) },
    yearlyCashflow,
    billBaseTotal: Math.round(billBase.totalInr),
    billSolarTotal: Math.round(billSolar.totalInr),
    sldSvg: renderSldSvg(sp, sz.kwp, batKwh),
    layoutSvg: renderLayoutSvg(sz.rows, sz.cols, sz.panels),
    deemedApproved: sz.kwp <= pack.metering.deemedKw,
  };
}
