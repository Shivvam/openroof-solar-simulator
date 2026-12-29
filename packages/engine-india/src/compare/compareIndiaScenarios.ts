import { CONSTANTS } from "../constants.js";
import type { Input } from "../contracts.js";
import type { DiscomPack } from "../contracts-extra.js";
import { runIndiaDispatch, type Chemistry } from "../battery/indiaBatteryDispatch.js";
import { calcAnnualBill } from "../billing/indiaBillingEngine.js";
import { MONTH_DAYS, STEPS_PER_DAY } from "../constants.js";

export type Verdict = "YES" | "MAYBE" | "NO";

export interface BatterySweepRow {
  kwh: number;
  addInr: number;
  annualSaving: number;
  selfSufficiencyPct: number;
  cycles: number;
  paybackY: number | null;
  outageHoursServed: number;
  verdictBill: Verdict;
  verdictResilience: Verdict;
}

function packPrice(kwh: number, chemistry: Chemistry): number {
  if (kwh <= 0) return 0;
  const spec = CONSTANTS.battery[chemistry];
  const map = spec.packInrMid as Record<string, number>;
  if (map[String(kwh)] !== undefined) return map[String(kwh)];
  const refKey = chemistry === "LFP" ? "5.12" : "5.0";
  return Math.round((map[refKey] / Number(refKey)) * kwh);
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

function judgeLifetime(annualSaving: number, price: number, years: number, fadePctYr: number, discountPct: number): Verdict {
  if (price <= 0) return annualSaving > 0 ? "YES" : "NO";
  const cases = [0.75, 1.0, 1.25];
  const nets = cases.map((mult) => {
    let npv = -price;
    for (let y = 1; y <= years; y++) {
      npv += (annualSaving * mult * Math.pow(1 - fadePctYr / 100, y - 1)) / Math.pow(1 + discountPct / 100, y);
    }
    return npv;
  });
  if (nets.every((n) => n > 0)) return "YES";
  if (nets.every((n) => n <= 0)) return "NO";
  return "MAYBE";
}

export function sweepBatteries(params: {
  input: Input;
  pack: DiscomPack;
  pvStepKwh: Float64Array;
  loadStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
  chemistry?: Chemistry;
}): BatterySweepRow[] {
  const chem = params.chemistry ?? params.input.battery.chemistry;
  const spec = CONSTANTS.battery[chem];
  const sizes = [0, ...spec.packsKwh];
  const baseDispatch = runIndiaDispatch({
    pv: params.pvStepKwh, load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
    gridUp: params.gridUp, topology: "ON_GRID", batteryKwh: 0, chemistry: chem,
  });
  const baseBill = calcAnnualBill({
    pack: params.pack, phase: params.input.connection.phase,
    monthImp: monthlySum(baseDispatch.imp), monthExp: monthlySum(baseDispatch.exp),
    monthGen: monthlySum(baseDispatch.pvUsed),
  }).totalInr;

  const voll = params.input.consumption.outage?.vollPerKwh ?? 0;
  const disc = params.input.finance.discountPct;

  return sizes.map((kwh) => {
    const d = runIndiaDispatch({
      pv: params.pvStepKwh, load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
      gridUp: params.gridUp, topology: kwh === 0 ? "ON_GRID" : "HYBRID",
      batteryKwh: kwh, chemistry: chem,
      strategy: params.input.battery.strategy, reservePct: params.input.battery.reservePct,
    });
    const bill = calcAnnualBill({
      pack: params.pack, phase: params.input.connection.phase,
      monthImp: monthlySum(d.imp), monthExp: monthlySum(d.exp),
      monthGen: monthlySum(d.pvUsed),
    }).totalInr;

    const addInr = packPrice(kwh, chem);
    const billSaving = Math.max(0, baseBill - bill);
    const unservedAvoided = Math.max(0, baseDispatch.totals.unserved - d.totals.unserved);
    const resilienceSaving = billSaving + unservedAvoided * voll;
    const totalLoad = d.totals.loadServed + d.totals.unserved;
    const selfSuff = totalLoad > 0 ? Math.max(0, Math.min(100, ((totalLoad - d.totals.imp) / totalLoad) * 100)) : 0;

    return {
      kwh,
      addInr,
      annualSaving: billSaving,
      selfSufficiencyPct: Number(selfSuff.toFixed(1)),
      cycles: Math.round(d.totals.cycles),
      paybackY: billSaving > 0 && addInr > 0 ? Number((addInr / billSaving).toFixed(2)) : null,
      outageHoursServed: d.totals.outageHoursServed,
      verdictBill: judgeLifetime(billSaving, addInr, spec.years, spec.fadePctYr, disc),
      verdictResilience: judgeLifetime(resilienceSaving, addInr, spec.years, spec.fadePctYr, disc),
    };
  });
}

export interface ScenarioComparison {
  id: string;
  label: string;
  topology: "ON_GRID" | "HYBRID";
  dcr: boolean;
  chemistry?: Chemistry;
  batteryKwh: number;
  addBatteryInr: number;
  annualSaving: number;
  verdictBill: Verdict;
}

export function compareIndiaScenarios(params: {
  input: Input;
  pack: DiscomPack;
  pvStepKwh: Float64Array;
  loadStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
}): ScenarioComparison[] {
  const lfp = sweepBatteries({ ...params, chemistry: "LFP" });
  const lead = sweepBatteries({ ...params, chemistry: "LEAD" });
  const bestLfp = lfp.slice(1).sort((a, b) => b.annualSaving - a.annualSaving)[0] ?? lfp[0];
  const bestLead = lead.slice(1).sort((a, b) => b.annualSaving - a.annualSaving)[0] ?? lead[0];

  return [
    { id: "on_grid_dcr", label: "On-Grid DCR", topology: "ON_GRID", dcr: true, batteryKwh: 0, addBatteryInr: 0, annualSaving: lfp[0].annualSaving, verdictBill: "YES" },
    { id: "on_grid_nondcr", label: "On-Grid Non-DCR", topology: "ON_GRID", dcr: false, batteryKwh: 0, addBatteryInr: 0, annualSaving: lfp[0].annualSaving, verdictBill: "YES" },
    { id: "hybrid_lfp", label: "Hybrid + LFP", topology: "HYBRID", dcr: true, chemistry: "LFP", batteryKwh: bestLfp.kwh, addBatteryInr: bestLfp.addInr, annualSaving: bestLfp.annualSaving, verdictBill: bestLfp.verdictBill },
    { id: "hybrid_lead", label: "Hybrid + Lead-Acid", topology: "HYBRID", dcr: true, chemistry: "LEAD", batteryKwh: bestLead.kwh, addBatteryInr: bestLead.addInr, annualSaving: bestLead.annualSaving, verdictBill: bestLead.verdictBill },
    { id: "on_grid_shift", label: "On-Grid + Load Shifting", topology: "ON_GRID", dcr: true, batteryKwh: 0, addBatteryInr: 0, annualSaving: lfp[0].annualSaving * 1.05, verdictBill: "YES" },
  ];
}

export function compareTwoSetups(a: { kwp: number; kwh: number; annualSaving: number; netCapex: number }, b: { kwp: number; kwh: number; annualSaving: number; netCapex: number }) {
  return {
    deltaKwp: b.kwp - a.kwp,
    deltaKwh: b.kwh - a.kwh,
    deltaAnnualSaving: b.annualSaving - a.annualSaving,
    deltaNetCapex: b.netCapex - a.netCapex,
    incrementalPaybackY: b.annualSaving > a.annualSaving ? (b.netCapex - a.netCapex) / (b.annualSaving - a.annualSaving) : null,
  };
}
