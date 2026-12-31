import { MONTH_DAYS, STEPS_PER_DAY } from "../constants.js";
import { calcAnnualBillV2 } from "./billingV2.js";
import { calcInvoiceV2, calcSubsidyV2, type InvoiceV2 } from "./cashflowV2.js";
import { CONSTANTS_V2, type InputV2, type TariffPackV2 } from "./contractsV2.js";
import { runIndiaDispatchV2 } from "./dispatchV2.js";

export type VerdictV2 = "YES" | "MAYBE" | "NO";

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

function judgeLifetimeV2(annualSaving: number, cost: number, maintYr: number, lifeYrs: number, fadePctYr: number, discPct: number): VerdictV2 {
  if (cost <= 0) return annualSaving > 0 ? "YES" : "NO";
  const nets = [0.75, 1.0, 1.25].map((mult) => {
    let npv = -cost;
    for (let y = 1; y <= lifeYrs; y++) {
      npv += (annualSaving * mult * Math.pow(1 - fadePctYr / 100, y - 1) - maintYr) / Math.pow(1 + discPct / 100, y);
    }
    return npv;
  });
  if (nets.every((n) => n > 0)) return "YES";
  if (nets.every((n) => n <= 0)) return "NO";
  return "MAYBE";
}

export interface BatterySweepV2Row {
  kwh: number;
  topology: "ON_GRID" | "HYBRID";
  invoice: InvoiceV2;
  subsidyTotal: number;
  netCapex: number;
  bessDeltaGrossInr: number;
  annualSaving: number;
  bessIncrementalSaving: number;
  selfSufficiencyPct: number;
  cycles: number;
  bessLifeYrs: number | null;
  backupHours: { meanCritical: number; eveningPeakCritical: number; withOneInverterAc: number };
  verdictBill: VerdictV2;
  verdictResilience: VerdictV2;
}

export function sweepBatteriesV2(params: {
  input: InputV2;
  pack: TariffPackV2;
  kwp: number;
  pvStepKwh: Float64Array;
  loadStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
  meanBaseCriticalKw: number;
  meanCriticalKw: number;
  meanEveningCriticalKw: number;
  invRatedAcKw?: number;
  invOffGridPeakKw?: number;
  maxBattChgKw?: number;
  maxBattDisKw?: number;
  chemistry?: "LFP" | "LEAD";
}): BatterySweepV2Row[] {
  const { input, pack, kwp } = params;
  const chem = params.chemistry ?? input.battery.chemistry;
  const spec = CONSTANTS_V2.battery[chem];
  const discPct = input.finance.discountPct ?? CONSTANTS_V2.finance.discountPctRes;
  const monthlyGrossKwh = monthlySum(params.loadStepKwh).reduce((a, b) => a + b, 0) / 12;

  const noSolarDisp = runIndiaDispatchV2({
    pv: new Float64Array(params.loadStepKwh.length), load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
    gridUp: params.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const baseBill = calcAnnualBillV2({
    pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw,
    monthImp: monthlySum(noSolarDisp.imp), monthExp: monthlySum(noSolarDisp.exp),
  }).totalInr;

  const pvOnlyDisp = runIndiaDispatchV2({
    pv: params.pvStepKwh, load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
    gridUp: params.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const pvOnlyBill = calcAnnualBillV2({
    pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw,
    monthImp: monthlySum(pvOnlyDisp.imp), monthExp: monthlySum(pvOnlyDisp.exp), monthGen: monthlySum(pvOnlyDisp.pvUsed),
  }).totalInr;

  const onGridInv = calcInvoiceV2({
    input: { ...input, solar: { ...input.solar, topology: "ON_GRID" }, battery: { ...input.battery, chemistry: chem, kwh: 0 } },
    pack, kwp, batteryKwh: 0,
  });

  return [0, ...spec.packsKwh].map((kwh) => {
    const topo: "ON_GRID" | "HYBRID" = kwh === 0 ? "ON_GRID" : "HYBRID";
    const rowInput: InputV2 = {
      ...input,
      solar: { ...input.solar, topology: topo },
      battery: { ...input.battery, chemistry: chem, kwh },
    };
    const d = runIndiaDispatchV2({
      pv: params.pvStepKwh, load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
      gridUp: params.gridUp, topology: topo, batteryKwh: kwh, chemistry: chem,
      coupling: input.battery.coupling, strategy: input.battery.strategy, reservePct: input.battery.reservePct,
      invRatedAcKw: params.invRatedAcKw, invOffGridPeakKw: params.invOffGridPeakKw,
      maxBattChgKw: params.maxBattChgKw, maxBattDisKw: params.maxBattDisKw, todSlots: pack.todSlots,
      ac15t: input.consumption.appliances.ac15t, acType: input.consumption.appliances.acType,
      acOnBackup: input.consumption.appliances.acOnBackup,
      meanBaseCriticalKw: params.meanBaseCriticalKw, meanCriticalKw: params.meanCriticalKw,
      meanEveningCriticalKw: params.meanEveningCriticalKw,
    });
    const bill = calcAnnualBillV2({
      pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw,
      monthImp: monthlySum(d.imp), monthExp: monthlySum(d.exp), monthGen: monthlySum(d.pvUsed),
    }).totalInr;

    const invoice = calcInvoiceV2({ input: rowInput, pack, kwp, batteryKwh: kwh });
    const subsidy = calcSubsidyV2({ input: rowInput, kwp, grossInr: invoice.gross, monthlyGrossKwh });
    const netCapex = Math.max(0, invoice.gross - subsidy.total);
    const bessDeltaGrossInr = kwh === 0 ? 0 : Math.max(0, invoice.gross - onGridInv.gross);
    const annualSaving = Math.max(0, baseBill - bill);
    const bessIncSave = kwh === 0 ? 0 : Math.max(0, pvOnlyBill - bill);
    const unservedAvoided = Math.max(0, pvOnlyDisp.totals.unserved - d.totals.unserved);
    const resSave = bessIncSave + unservedAvoided * input.consumption.outage.vollPerKwh;
    const totalLoad = d.totals.loadServed + d.totals.unserved;
    const selfSuff = totalLoad > 0 ? Math.max(0, Math.min(100, ((totalLoad - d.totals.imp) / totalLoad) * 100)) : 0;
    const bessLifeYrs = kwh > 0 ? Math.max(1, Math.min(spec.years, Math.floor(spec.cycles / Math.max(1, d.totals.cycles)))) : null;

    return {
      kwh, topology: topo, invoice, subsidyTotal: subsidy.total, netCapex, bessDeltaGrossInr,
      annualSaving, bessIncrementalSaving: bessIncSave,
      selfSufficiencyPct: Number(selfSuff.toFixed(1)),
      cycles: Math.round(d.totals.cycles),
      bessLifeYrs,
      backupHours: d.backupHours,
      verdictBill: kwh === 0 ? "YES" : judgeLifetimeV2(bessIncSave, bessDeltaGrossInr, spec.maintInrYr, bessLifeYrs ?? spec.years, spec.fadePctYr, discPct),
      verdictResilience: kwh === 0 ? "NO" : judgeLifetimeV2(resSave, bessDeltaGrossInr, spec.maintInrYr, bessLifeYrs ?? spec.years, spec.fadePctYr, discPct),
    };
  });
}

export interface ScenarioV2Row {
  id: string;
  label: string;
  topology: "ON_GRID" | "HYBRID";
  dcr: boolean;
  chemistry?: "LFP" | "LEAD";
  batteryKwh: number;
  netCapex: number;
  annualSaving: number;
  verdictBill: VerdictV2;
}

export function compareIndiaScenariosV2(params: {
  input: InputV2;
  pack: TariffPackV2;
  kwp: number;
  pvStepKwh: Float64Array;
  loadStepKwh: Float64Array;
  shiftedLoadStepKwh: Float64Array;
  criticalStepKwh: Float64Array;
  gridUp: Uint8Array;
  meanBaseCriticalKw: number;
  meanCriticalKw: number;
  meanEveningCriticalKw: number;
}): ScenarioV2Row[] {
  const lfp = sweepBatteriesV2({ ...params, chemistry: "LFP" });
  const lead = sweepBatteriesV2({ ...params, chemistry: "LEAD" });
  const bestLfp = lfp.slice(1).sort((a, b) => b.bessIncrementalSaving - a.bessIncrementalSaving)[0] ?? lfp[0];
  const bestLead = lead.slice(1).sort((a, b) => b.bessIncrementalSaving - a.bessIncrementalSaving)[0] ?? lead[0];

  // Real 35,040-step load-shifting dispatch + re-billing (replaces v1's hardcoded * 1.05!)
  const noSolarDisp = runIndiaDispatchV2({
    pv: new Float64Array(params.loadStepKwh.length), load: params.loadStepKwh, criticalLoad: params.criticalStepKwh,
    gridUp: params.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const baseBill = calcAnnualBillV2({
    pack: params.pack, areaType: params.input.connection.areaType, phase: params.input.connection.phase,
    sanctionedKw: params.input.connection.sanctionedKw,
    monthImp: monthlySum(noSolarDisp.imp), monthExp: monthlySum(noSolarDisp.exp),
  }).totalInr;
  const shiftDisp = runIndiaDispatchV2({
    pv: params.pvStepKwh, load: params.shiftedLoadStepKwh, criticalLoad: params.criticalStepKwh,
    gridUp: params.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const shiftBill = calcAnnualBillV2({
    pack: params.pack, areaType: params.input.connection.areaType, phase: params.input.connection.phase,
    sanctionedKw: params.input.connection.sanctionedKw,
    monthImp: monthlySum(shiftDisp.imp), monthExp: monthlySum(shiftDisp.exp), monthGen: monthlySum(shiftDisp.pvUsed),
  }).totalInr;

  const nonDcrInv = calcInvoiceV2({
    input: { ...params.input, solar: { ...params.input.solar, topology: "ON_GRID", dcr: false }, battery: { ...params.input.battery, kwh: 0 } },
    pack: params.pack, kwp: params.kwp, batteryKwh: 0,
  });

  return [
    { id: "on_grid_dcr", label: "On-Grid DCR", topology: "ON_GRID", dcr: true, batteryKwh: 0, netCapex: lfp[0].netCapex, annualSaving: lfp[0].annualSaving, verdictBill: "YES" },
    { id: "on_grid_nondcr", label: "On-Grid Non-DCR", topology: "ON_GRID", dcr: false, batteryKwh: 0, netCapex: nonDcrInv.gross, annualSaving: lfp[0].annualSaving, verdictBill: "YES" },
    { id: "hybrid_lfp", label: "Hybrid + LFP", topology: "HYBRID", dcr: true, chemistry: "LFP", batteryKwh: bestLfp.kwh, netCapex: bestLfp.netCapex, annualSaving: bestLfp.annualSaving, verdictBill: bestLfp.verdictBill },
    { id: "hybrid_lead", label: "Hybrid + Lead-Acid", topology: "HYBRID", dcr: true, chemistry: "LEAD", batteryKwh: bestLead.kwh, netCapex: bestLead.netCapex, annualSaving: bestLead.annualSaving, verdictBill: bestLead.verdictBill },
    { id: "on_grid_shift", label: "On-Grid + Load Shifting", topology: "ON_GRID", dcr: true, batteryKwh: 0, netCapex: lfp[0].netCapex, annualSaving: Math.max(0, baseBill - shiftBill), verdictBill: "YES" },
  ];
}
