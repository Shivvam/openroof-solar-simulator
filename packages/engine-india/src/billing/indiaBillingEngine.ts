import { CONSTANTS } from "../constants.js";
import type { DiscomPack } from "../contracts-extra.js";
import { assertCompleteTariff } from "../contracts-extra.js";
import { slabEnergyCharge } from "./slabMath.js";

export type MeteringMode = "NET" | "NET_BILLING" | "GROSS" | "VIRTUAL";

export interface MonthlyBillInput {
  pack: DiscomPack;
  phase?: 1 | 3;
  mode?: MeteringMode;
  importKwh: number;
  exportKwh?: number;
  selfConsumedKwh?: number;
  generationKwh?: number;
  bankInKwh?: number;
  exportRateOverride?: number;
  exportFeePerKwh?: number;
  demandKw?: number;
  demandPerKwMonth?: number;
  vnmRatio?: number;
  settleBank?: boolean;
}

export interface MonthlyBillResult {
  fixed: number;
  energy: number;
  fppa: number;
  duty: number;
  exportCredit: number;
  exportFee: number;
  demandCharge: number;
  subsidyReduction: number;
  billSubsidyEligible: boolean;
  bankOutKwh: number;
  totalInr: number;
}

export function checkDelhiBillSubsidy(grossKwh: number): { eligible: boolean; reductionPct: number; capInr?: number } {
  const cfg = CONSTANTS.delhiBill;
  if (grossKwh <= cfg.fullMaxKwh) return { eligible: true, reductionPct: 100 };
  if (grossKwh <= cfg.partialMaxKwh) return { eligible: true, reductionPct: 50, capInr: cfg.partialCapInr };
  return { eligible: false, reductionPct: 0 };
}

export function calcMonthlyBill(inp: MonthlyBillInput): MonthlyBillResult {
  const { pack } = inp;
  assertCompleteTariff(pack);
  const phase = inp.phase ?? 1;
  const mode = inp.mode ?? pack.metering.domestic;
  const fixed = phase === 3 ? pack.fixed.p3 : pack.fixed.p1;
  const rawImp = Math.max(0, inp.importKwh);
  const rawExp = Math.max(0, inp.exportKwh ?? 0);
  const gen = Math.max(0, inp.generationKwh ?? rawExp);
  const selfUsed = Math.max(0, inp.selfConsumedKwh ?? Math.max(0, gen - rawExp));
  const bankIn = Math.max(0, inp.bankInKwh ?? 0);
  const expRate = inp.exportRateOverride ?? pack.metering.exportRate;
  const expFeeRate = inp.exportFeePerKwh ?? pack.metering.networkFee?.perKwh ?? 0;

  let billedUnits = rawImp;
  let bankOutKwh = 0;
  let exportCredit = 0;

  if (mode === "NET" || mode === "VIRTUAL") {
    const effExp = mode === "VIRTUAL" ? rawExp * (inp.vnmRatio ?? 1) : rawExp;
    const net = rawImp - effExp - bankIn;
    if (net >= 0) {
      billedUnits = net;
      bankOutKwh = 0;
    } else {
      billedUnits = 0;
      const surplus = -net;
      if (inp.settleBank) {
        exportCredit = surplus * expRate;
        bankOutKwh = 0;
      } else {
        bankOutKwh = surplus;
      }
    }
  } else if (mode === "NET_BILLING") {
    billedUnits = rawImp;
    exportCredit = rawExp * expRate;
  } else if (mode === "GROSS") {
    billedUnits = rawImp;
    exportCredit = gen * expRate;
  }

  const energy = slabEnergyCharge(billedUnits, pack.slabs);
  const fppa = billedUnits * (pack.fppa ?? 0);
  const duty = (energy + fppa) * ((pack.dutyPct ?? 0) / 100);
  const exportFee = rawExp * expFeeRate;
  const demandCharge = (inp.demandKw ?? 0) * (inp.demandPerKwMonth ?? 0);

  // Free-unit cliff check on pack's stated basis (e.g., Delhi uses GROSS_INCL_SOLAR)
  let billSubsidyEligible = true;
  let subsidyReduction = 0;
  if (pack.freeUnits) {
    const basisKwh = pack.freeUnits.basis === "GROSS_INCL_SOLAR" ? rawImp + selfUsed : rawImp;
    if (pack.id.startsWith("BSES") || pack.id === "TPDDL" || pack.id === "NDMC" || pack.state === "DL") {
      const dl = checkDelhiBillSubsidy(basisKwh);
      billSubsidyEligible = dl.eligible;
      if (dl.eligible) {
        const rawSub = (fixed + energy + fppa + duty) * (dl.reductionPct / 100);
        subsidyReduction = dl.capInr !== undefined ? Math.min(rawSub, dl.capInr) : rawSub;
      }
    } else if (basisKwh > pack.freeUnits.kwh && pack.freeUnits.cliff) {
      billSubsidyEligible = false;
    } else {
      subsidyReduction = slabEnergyCharge(Math.min(basisKwh, pack.freeUnits.kwh), pack.slabs);
    }
  }

  const totalInr = fixed + energy + fppa + duty + demandCharge + exportFee - exportCredit - subsidyReduction;

  return {
    fixed,
    energy,
    fppa,
    duty,
    exportCredit,
    exportFee,
    demandCharge,
    subsidyReduction,
    billSubsidyEligible,
    bankOutKwh,
    totalInr,
  };
}

export function calcAnnualBill(params: {
  pack: DiscomPack;
  phase?: 1 | 3;
  mode?: MeteringMode;
  monthImp: number[];
  monthExp: number[];
  monthGen?: number[];
  monthSelf?: number[];
  exportFeePerKwh?: number;
}): { totalInr: number; months: MonthlyBillResult[]; annualExportCredit: number } {
  const { pack } = params;
  const settleEvery = pack.metering.settlement === "MONTHLY" ? 1 : pack.metering.settlement === "QUARTERLY" ? 3 : 12;
  let bank = 0;
  let totalInr = 0;
  let annualExportCredit = 0;
  const months: MonthlyBillResult[] = [];
  for (let m = 0; m < 12; m++) {
    const settle = (m + 1) % settleEvery === 0;
    const r = calcMonthlyBill({
      pack,
      phase: params.phase,
      mode: params.mode,
      importKwh: params.monthImp[m] ?? 0,
      exportKwh: params.monthExp[m] ?? 0,
      generationKwh: params.monthGen?.[m],
      selfConsumedKwh: params.monthSelf?.[m],
      bankInKwh: bank,
      settleBank: settle,
      exportFeePerKwh: params.exportFeePerKwh,
    });
    bank = r.bankOutKwh;
    totalInr += r.totalInr;
    annualExportCredit += r.exportCredit;
    months.push(r);
  }
  return { totalInr, months, annualExportCredit };
}
