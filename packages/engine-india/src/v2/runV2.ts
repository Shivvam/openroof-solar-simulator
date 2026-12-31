import { MONTH_DAYS, STEPS_PER_DAY } from "../constants.js";
import { calcAnnualBillV2, invertBillToMonthlyKwhV2 } from "./billingV2.js";
import { runIndiaCashflowV2, type LifecycleCashflowV2 } from "./cashflowV2.js";
import { resolveClimateCell, type ClimateCell } from "./climatology.js";
import { compareIndiaScenariosV2, sweepBatteriesV2, type BatterySweepV2Row, type ScenarioV2Row } from "./compareV2.js";
import { CONSTANTS_V2, type InputV2, type ProvenanceBadge, type TariffPackV2 } from "./contractsV2.js";
import { runIndiaDispatchV2, type DispatchV2Result } from "./dispatchV2.js";
import { runIndiaLoadModelV2 } from "./loadModelV2.js";
import { runIndiaPvModelV2, type PvModelV2Result } from "./pvModelV2.js";
import { sizeIndiaArrayV2, type ArraySizeV2Result } from "./arraySizerV2.js";
import { planStringsV2, type StringPlanV2 } from "./stringSizerV2.js";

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

export interface EmissionsV2 {
  ceaVintage: string;
  co2Yr1TonnesWa: number;
  co2Yr1TonnesCm: number;
  co2Life25TonnesWa: number;
  equivalentMatureTrees: number;
}

export function calcEmissionsV2(year1ActiveKwh: number, degradationPct = CONSTANTS_V2.finance.degradationPct, years = CONSTANTS_V2.finance.years): EmissionsV2 {
  const em = CONSTANTS_V2.emissions;
  let cum25 = 0;
  for (let y = 1; y <= years; y++) cum25 += year1ActiveKwh * Math.pow(1 - degradationPct / 100, y - 1);
  const co2Yr1TonnesWa = (year1ActiveKwh * em.gridWeightedAvgKgPerKwh) / 1000;
  const co2Yr1TonnesCm = (year1ActiveKwh * em.gridCombinedMarginKgPerKwh) / 1000;
  const co2Life25TonnesWa = (cum25 * em.gridWeightedAvgKgPerKwh) / 1000;
  return {
    ceaVintage: em.ceaVintage,
    co2Yr1TonnesWa: Number(co2Yr1TonnesWa.toFixed(2)),
    co2Yr1TonnesCm: Number(co2Yr1TonnesCm.toFixed(2)),
    co2Life25TonnesWa: Number(co2Life25TonnesWa.toFixed(2)),
    equivalentMatureTrees: Math.round(co2Life25TonnesWa / em.treeLife25YrKg * 1000),
  };
}

export interface RichSimulationV2Result {
  cell: ClimateCell;
  sizing: ArraySizeV2Result;
  pv: PvModelV2Result;
  strings: StringPlanV2;
  dispatch: DispatchV2Result;
  cashflow: LifecycleCashflowV2;
  sweep: BatterySweepV2Row[];
  scenarios: ScenarioV2Row[];
  emissions: EmissionsV2;
  billBaseTotal: number;
  billPvOnlyTotal: number;
  billSolarBessTotal: number;
  complianceFlags: string[];
  warnings: string[];
  provenance: ProvenanceBadge[];
}

export function runRichSimulationV2(params: { input: InputV2; pack: TariffPackV2 }): RichSimulationV2Result {
  const { input, pack } = params;
  const cell = resolveClimateCell(input.location.lat, input.location.lon, input.location.state);
  const invertBillFn = (inr: number) => invertBillToMonthlyKwhV2(inr, pack, input.connection.areaType, input.connection.phase, input.connection.sanctionedKw);
  const pvProbeInput = {
    cell, tiltDeg: input.solar.tiltDeg, azimuthDeg: input.solar.azimuthDeg,
    structureType: input.solar.structureType, cleaning: input.solar.cleaning,
    shadePct: input.solar.shadePct, wiringPct: input.solar.wiringPct, tech: input.solar.tech,
  };

  const sizing = sizeIndiaArrayV2({
    mode: input.solar.sizing, monthlyKwh: input.consumption.monthlyKwh, offsetPct: input.solar.offsetPct,
    kwp: input.solar.kwp, panels: input.solar.panels, panelW: input.solar.panelW,
    roofMult: input.solar.roofMult, sanctionedKw: input.connection.sanctionedKw,
    maxSolarToSanctionedRatio: pack.maxSolarToSanctionedRatio, pvProbeInput,
  });

  const pv = runIndiaPvModelV2({ ...pvProbeInput, kwp: sizing.kwp });
  const ld = runIndiaLoadModelV2({ input, cell, pvStepKwh: pv.stepKwh, invertBillFn });
  const ldShifted = runIndiaLoadModelV2({ input, cell, pvStepKwh: pv.stepKwh, invertBillFn, shiftDeferrableToSolar: true });
  const strings = planStringsV2({
    panels: sizing.panels, panelW: sizing.panelW, kwp: sizing.kwp,
    topology: input.solar.topology, phase: input.connection.phase, cell,
    structureType: input.solar.structureType, tech: input.solar.tech,
  });

  const batKwh = input.solar.topology === "ON_GRID" ? 0 : input.battery.kwh;
  const noSolar = runIndiaDispatchV2({
    pv: new Float64Array(pv.stepKwh.length), load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const pvOnly = runIndiaDispatchV2({
    pv: pv.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });
  const dispatch = runIndiaDispatchV2({
    pv: pv.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: input.solar.topology, batteryKwh: batKwh,
    chemistry: input.battery.chemistry, coupling: input.battery.coupling,
    strategy: input.battery.strategy, reservePct: input.battery.reservePct,
    invRatedAcKw: strings.inverter.ratedAcKw, invOffGridPeakKw: strings.inverter.offGridPeakKw,
    maxBattChgKw: strings.inverter.maxBattChgKw, maxBattDisKw: strings.inverter.maxBattDisKw,
    todSlots: pack.todSlots, ac15t: input.consumption.appliances.ac15t,
    acType: input.consumption.appliances.acType, acOnBackup: input.consumption.appliances.acOnBackup,
    meanBaseCriticalKw: ld.meanBaseCriticalKw, meanCriticalKw: ld.meanCriticalKw,
    meanEveningCriticalKw: ld.meanEveningCriticalKw,
  });

  const billBase = calcAnnualBillV2({ pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw, contractDemandKva: input.connection.contractDemandKva, powerFactor: input.connection.powerFactor, monthImp: monthlySum(noSolar.imp), monthExp: monthlySum(noSolar.exp) });
  const billPvOnly = calcAnnualBillV2({ pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw, contractDemandKva: input.connection.contractDemandKva, powerFactor: input.connection.powerFactor, monthImp: monthlySum(pvOnly.imp), monthExp: monthlySum(pvOnly.exp), monthGen: monthlySum(pvOnly.pvUsed) });
  const billSolar = calcAnnualBillV2({ pack, areaType: input.connection.areaType, phase: input.connection.phase, sanctionedKw: input.connection.sanctionedKw, contractDemandKva: input.connection.contractDemandKva, powerFactor: input.connection.powerFactor, monthImp: monthlySum(dispatch.imp), monthExp: monthlySum(dispatch.exp), monthGen: monthlySum(dispatch.pvUsed) });

  const pvSavingY1 = Math.max(0, billBase.totalInr - billPvOnly.totalInr);
  const bessSavingY1 = Math.max(0, billPvOnly.totalInr - billSolar.totalInr);
  const avgRate = noSolar.totals.imp > 0 ? billBase.totalInr / noSolar.totals.imp : 7;
  const monthlyGrossKwh = ld.monthlyKwh.reduce((a, b) => a + b, 0) / 12;

  const cashflow = runIndiaCashflowV2({
    input, pack, kwp: sizing.kwp, batteryKwh: batKwh, annualCycles: dispatch.totals.cycles,
    yearKwh: pv.yearKwh, pvSavingY1, bessSavingY1, discomAvgRate: avgRate, monthlyGrossKwh,
  });
  const sweep = sweepBatteriesV2({
    input, pack, kwp: sizing.kwp, pvStepKwh: pv.stepKwh, loadStepKwh: ld.totalStepKwh,
    criticalStepKwh: ld.criticalStepKwh, gridUp: ld.gridUp,
    meanBaseCriticalKw: ld.meanBaseCriticalKw, meanCriticalKw: ld.meanCriticalKw,
    meanEveningCriticalKw: ld.meanEveningCriticalKw,
    invRatedAcKw: strings.inverter.ratedAcKw, invOffGridPeakKw: strings.inverter.offGridPeakKw,
    maxBattChgKw: strings.inverter.maxBattChgKw, maxBattDisKw: strings.inverter.maxBattDisKw,
  });
  const scenarios = compareIndiaScenariosV2({
    input, pack, kwp: sizing.kwp, pvStepKwh: pv.stepKwh, loadStepKwh: ld.totalStepKwh,
    shiftedLoadStepKwh: ldShifted.totalStepKwh, criticalStepKwh: ld.criticalStepKwh, gridUp: ld.gridUp,
    meanBaseCriticalKw: ld.meanBaseCriticalKw, meanCriticalKw: ld.meanCriticalKw,
    meanEveningCriticalKw: ld.meanEveningCriticalKw,
  });
  const emissions = calcEmissionsV2(pv.yearKwh, input.finance.degradationPct, input.finance.years);

  const complianceFlags: string[] = [];
  if (sizing.sanctionedLoadWarning) complianceFlags.push("SANCTIONED_LOAD_ENHANCEMENT_REQUIRED");
  if (sizing.kwp > pack.ceigThresholdKw) complianceFlags.push("CEIG_REQUIRED");
  if (pack.dtCapacityLimitPct < 100) complianceFlags.push("DT_CAPACITY_CHECK");

  const warnings = Array.from(new Set([
    ...cashflow.subsidy.warnings,
    ...dispatch.warnings,
    ...complianceFlags,
  ]));

  const provenance: ProvenanceBadge[] = [
    { field: "climatology", tier: "TIER_1_STATUTORY", sourceRef: cell.sourceRef, vintageDate: CONSTANTS_V2.vintage, editable: false },
    { field: "tariff", tier: "TIER_1_STATUTORY", sourceRef: pack.orderRef, vintageDate: pack.effectiveFrom, editable: false },
    { field: "gst", tier: "TIER_1_STATUTORY", sourceRef: "CBIC Notif. 9/2025-IT(Rate) & 15/2025-CT(Rate)", vintageDate: CONSTANTS_V2.gst.effective, editable: true },
    { field: "emissions", tier: "TIER_1_STATUTORY", sourceRef: `CEA CO2 Baseline ${CONSTANTS_V2.emissions.ceaVintage}`, vintageDate: "2026-08-01", editable: false },
    { field: "pricing", tier: input.solar.quotePreGst || input.solar.quoteGross || input.epc?.pricePerW ? "USER_OVERRIDE" : "TIER_2_EMPIRICAL", sourceRef: input.solar.quotePreGst || input.solar.quoteGross || input.epc?.pricePerW ? "User override" : "2026 Indian EPC/BESS pre-GST survey", vintageDate: CONSTANTS_V2.vintage, editable: true },
    { field: "tierMult", tier: "TIER_3_HEURISTIC", sourceRef: "Regional EPC logistics heuristic", vintageDate: CONSTANTS_V2.vintage, editable: true },
  ];

  return {
    cell, sizing, pv, strings, dispatch, cashflow, sweep, scenarios, emissions,
    billBaseTotal: billBase.totalInr, billPvOnlyTotal: billPvOnly.totalInr, billSolarBessTotal: billSolar.totalInr,
    complianceFlags, warnings, provenance,
  };
}
