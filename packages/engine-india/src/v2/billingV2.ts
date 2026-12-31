import { type AreaType, type TariffPackV2, type TariffScheduleV2 } from "./contractsV2.js";
export { V2_DISCOM_PACKS } from "./discomPacksV2.js";

function computeSlabs(units: number, slabs: Array<{ maxKwh: number | null; rate: number }>): number {
  let rem = Math.max(0, units);
  let prev = 0;
  let total = 0;
  for (const s of slabs) {
    if (rem <= 0) break;
    const cap = s.maxKwh === null ? Infinity : Math.max(0, s.maxKwh - prev);
    const take = Math.min(rem, cap);
    total += take * s.rate;
    rem -= take;
    if (s.maxKwh !== null) prev = s.maxKwh;
  }
  return total;
}

function resolveFixedCharge(
  model: TariffScheduleV2["fixedChargeModel"],
  units: number,
  phase: 1 | 3,
  sanctionedKw: number,
  contractDemandKva?: number,
): number {
  switch (model.type) {
    case "FLAT_PHASE":
      return phase === 3 ? model.p3 : model.p1;
    case "PER_KW_SANCTIONED":
      return Math.max(model.minInr ?? 0, sanctionedKw * model.ratePerKw);
    case "UNIT_BANDED": {
      const band = model.bands.find((b) => units <= b.maxKwh) ?? model.bands[model.bands.length - 1];
      return band?.inr ?? 0;
    }
    case "DEEMED_LOAD_MP": {
      if (units <= model.aboveKwh) {
        const band = model.flatBands.find((b) => units <= b.maxKwh) ?? model.flatBands[model.flatBands.length - 1];
        return band?.inr ?? 0;
      }
      const steps01 = Math.ceil(units / model.unitsPer01Kw); // e.g., 155 / 15 -> 11 -> 1.1 kW
      const rateBand = model.slabRatesPer01Kw.find((b) => units <= b.maxKwh) ?? model.slabRatesPer01Kw[model.slabRatesPer01Kw.length - 1];
      return steps01 * (rateBand?.inr ?? 0);
    }
    case "DEMAND_KVAH": {
      const cd = contractDemandKva ?? sanctionedKw;
      return cd * (model.minBillingDemandPct / 100) * model.ratePerKva;
    }
  }
}

export interface CycleBillV2Result {
  fixed: number;
  energy: number;
  wheeling: number;
  fppas: number;
  duty: number;
  exportCredit: number;
  subsidyReduction: number;
  billSubsidyEligible: boolean;
  bankOutKwh: number;
  totalInr: number;
  billedUnits: number;
  billedKvah?: number;
}

export function calcCycleBillV2(params: {
  pack: TariffPackV2;
  areaType?: AreaType;
  phase?: 1 | 3;
  sanctionedKw?: number;
  contractDemandKva?: number;
  powerFactor?: number;
  importKwh: number;
  exportKwh?: number;
  selfConsumedKwh?: number;
  generationKwh?: number;
  bankInKwh?: number;
  settleBank?: boolean;
}): CycleBillV2Result {
  const { pack } = params;
  const sched: TariffScheduleV2 = (params.areaType && pack.areaVariants?.[params.areaType]) || pack;
  const phase = params.phase ?? 1;
  const rawImp = Math.max(0, params.importKwh);
  const rawExp = Math.max(0, params.exportKwh ?? 0);
  const gen = Math.max(0, params.generationKwh ?? rawExp);
  const selfUsed = Math.max(0, params.selfConsumedKwh ?? Math.max(0, gen - rawExp));
  const bankIn = Math.max(0, params.bankInKwh ?? 0);

  let billedKwh = rawImp;
  let bankOutKwh = 0;
  let exportCredit = 0;

  if (pack.metering.mode === "NET" || pack.metering.mode === "VIRTUAL") {
    const effExp = pack.metering.mode === "VIRTUAL" ? rawExp * (pack.metering.vnmRatio ?? 1) : rawExp;
    const net = rawImp - effExp - bankIn;
    if (net >= 0) billedKwh = net;
    else {
      billedKwh = 0;
      if (params.settleBank) exportCredit = -net * pack.metering.exportRate;
      else bankOutKwh = -net;
    }
  } else if (pack.metering.mode === "NET_BILLING") {
    exportCredit = rawExp * pack.metering.exportRate;
  } else {
    exportCredit = gen * pack.metering.exportRate;
  }

  const isKvah = sched.fixedChargeModel.type === "DEMAND_KVAH";
  const pf = Math.min(1, Math.max(0.7, params.powerFactor ?? 0.95));
  const billedUnits = isKvah ? billedKwh / pf : billedKwh;

  const slabs = sched.slabStructure.mode === "TELESCOPIC"
    ? sched.slabStructure.slabs
    : (sched.slabStructure.groups.find((g) => g.maxCycleKwh === null || billedUnits <= g.maxCycleKwh) ?? sched.slabStructure.groups[sched.slabStructure.groups.length - 1]).slabs;

  const energy = computeSlabs(billedUnits, slabs);
  const wheeling = billedUnits * sched.wheelingInrPerKwh;
  const fixed = resolveFixedCharge(sched.fixedChargeModel, billedUnits, phase, params.sanctionedKw ?? 3, params.contractDemandKva);

  const fppas = sched.fppas.mode === "INR_PER_KWH"
    ? billedUnits * sched.fppas.value
    : sched.fppas.mode === "PCT_ENERGY"
      ? (energy * sched.fppas.value) / 100
      : ((energy + fixed) * sched.fppas.value) / 100;

  let duty = 0;
  if (sched.electricityDuty.mode === "PAISE_PER_KWH") {
    duty = billedUnits * (sched.electricityDuty.rate / 100);
  } else {
    const pct = sched.electricityDuty.mode === "FLAT_PCT"
      ? sched.electricityDuty.pct
      : (sched.electricityDuty.tiers.find((t) => t.maxKwh === null || billedUnits <= t.maxKwh) ?? sched.electricityDuty.tiers[sched.electricityDuty.tiers.length - 1]).pct;
    const baseVal = sched.electricityDuty.base === "ENERGY"
      ? energy
      : sched.electricityDuty.base === "ENERGY_FPPA"
        ? energy + fppas
        : energy + fppas + fixed;
    duty = (baseVal * pct) / 100;
  }

  let billSubsidyEligible = true;
  let subsidyReduction = 0;
  if (sched.subsidyCliff) {
    const basisKwh = sched.subsidyCliff.basis === "GROSS_INCL_SOLAR" ? rawImp + selfUsed : billedKwh;
    const match = sched.subsidyCliff.rules.find((r) => basisKwh <= r.maxKwh);
    if (!match) {
      billSubsidyEligible = false;
    } else if (match.type === "FREE_PCT") {
      const raw = ((fixed + energy + wheeling + fppas + duty) * match.value) / 100;
      subsidyReduction = match.capInr !== undefined ? Math.min(raw, match.capInr) : raw;
    } else if (match.type === "CAP_BILL_INR") {
      subsidyReduction = Math.max(0, fixed + energy + wheeling + fppas + duty - match.value);
    } else {
      subsidyReduction = computeSlabs(Math.min(basisKwh, match.value), slabs);
    }
  }

  const totalInr = fixed + energy + wheeling + fppas + duty - exportCredit - subsidyReduction;
  return {
    fixed, energy, wheeling, fppas, duty, exportCredit, subsidyReduction,
    billSubsidyEligible, bankOutKwh, totalInr, billedUnits,
    ...(isKvah ? { billedKvah: billedUnits } : {}),
  };
}

export function calcAnnualBillV2(params: {
  pack: TariffPackV2;
  areaType?: AreaType;
  phase?: 1 | 3;
  sanctionedKw?: number;
  contractDemandKva?: number;
  powerFactor?: number;
  monthImp: number[];
  monthExp: number[];
  monthGen?: number[];
  monthSelf?: number[];
}): { totalInr: number; annualExportCredit: number; cycles: CycleBillV2Result[] } {
  const { pack } = params;
  const cm = pack.billingCycleMonths;
  const totalCycles = cm === 2 ? 6 : 12;
  const settleEvery = pack.metering.settlement === "MONTHLY" ? 1
    : pack.metering.settlement === "BIMONTHLY" ? 1
      : pack.metering.settlement === "QUARTERLY" ? Math.max(1, 3 / cm)
        : totalCycles;

  let bank = 0, totalInr = 0, annualExportCredit = 0;
  const cycles: CycleBillV2Result[] = [];
  for (let c = 0; c < totalCycles; c++) {
    const m0 = c * cm;
    let imp = 0, exp = 0, gen = 0, self = 0;
    for (let k = 0; k < cm; k++) {
      imp += params.monthImp[m0 + k] ?? 0;
      exp += params.monthExp[m0 + k] ?? 0;
      gen += params.monthGen?.[m0 + k] ?? 0;
      self += params.monthSelf?.[m0 + k] ?? 0;
    }
    const r = calcCycleBillV2({
      pack, areaType: params.areaType, phase: params.phase,
      sanctionedKw: params.sanctionedKw, contractDemandKva: params.contractDemandKva, powerFactor: params.powerFactor,
      importKwh: imp, exportKwh: exp, generationKwh: params.monthGen ? gen : undefined,
      selfConsumedKwh: params.monthSelf ? self : undefined,
      bankInKwh: bank, settleBank: (c + 1) % settleEvery === 0,
    });
    bank = r.bankOutKwh; totalInr += r.totalInr; annualExportCredit += r.exportCredit;
    cycles.push(r);
  }
  return { totalInr, annualExportCredit, cycles };
}

export function invertBillToMonthlyKwhV2(monthlyInr: number, pack: TariffPackV2, areaType: AreaType = "URBAN", phase: 1 | 3 = 1, sanctionedKw = 3): number {
  const targetCycleInr = monthlyInr * pack.billingCycleMonths;
  let lo = 0, hi = 20000 * pack.billingCycleMonths;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) * 0.5;
    const b = calcCycleBillV2({ pack, areaType, phase, sanctionedKw, importKwh: mid }).totalInr;
    if (b < targetCycleInr) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) * 0.5) / pack.billingCycleMonths;
}
