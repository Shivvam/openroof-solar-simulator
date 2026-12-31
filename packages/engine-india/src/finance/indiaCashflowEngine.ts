import { CONSTANTS } from "../constants.js";
import type { Input } from "../contracts.js";
import type { DiscomPack } from "../contracts-extra.js";

export interface GstBreakdown {
  preGst: number;
  equipBase: number;
  gst5: number;
  serviceBase: number;
  gst18: number;
  gst: number;
  effectivePct: number;
  grossBeforeMeter: number;
  meterFee: number;
  gross: number;
}

export function calcCompositeGst(preGst: number, meterFee = 0, composite = true): GstBreakdown {
  const g = CONSTANTS.gst;
  if (!composite) {
    const gst = preGst * g.serviceRate;
    return {
      preGst, equipBase: 0, gst5: 0, serviceBase: preGst, gst18: gst, gst,
      effectivePct: preGst > 0 ? (gst / preGst) * 100 : 0,
      grossBeforeMeter: preGst + gst, meterFee, gross: preGst + gst + meterFee,
    };
  }
  const equipBase = preGst * g.equipShare;
  const serviceBase = preGst * g.serviceShare;
  const gst5 = equipBase * g.equipRate;
  const gst18 = serviceBase * g.serviceRate;
  const gst = gst5 + gst18;
  const effectivePct = preGst > 0 ? Number(((gst / preGst) * 100).toFixed(4)) : 0;
  return {
    preGst, equipBase, gst5, serviceBase, gst18, gst, effectivePct,
    grossBeforeMeter: preGst + gst, meterFee, gross: preGst + gst + meterFee,
  };
}

export function backCalcPreGst(grossInclGst: number, composite = true): number {
  const g = CONSTANTS.gst;
  const factor = composite ? 1 + g.equipShare * g.equipRate + g.serviceShare * g.serviceRate : 1 + g.serviceRate;
  return grossInclGst / factor;
}

export function calcEmi(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export interface SubsidyResult {
  cfa: number;
  topup: number;
  total: number;
  eligibleKw: number;
  gbi: number;
  warnings: string[];
}

export function calcSubsidy(input: Input, kwp: number, quotePreGst: number): SubsidyResult {
  const warnings: string[] = [];
  const c = CONSTANTS.cfa;
  const sch = CONSTANTS.scheme;
  const isSpecial = c.special.includes(input.location.state);

  if (input.finance.model === "OPEX") return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings: ["OPEX_NO_CFA"] };
  if (!input.finance.central) return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };

  // Portal pause / end warnings
  if (input.asOf >= sch.pausedFrom && input.asOf <= "2027-01-04") warnings.push("PMSG_PORTAL_PAUSED");
  if (input.installSubmitDate > sch.installSubmitBy) {
    warnings.push("PMSG_ENDED");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }
  warnings.push("PMSG_SLOT_NOT_GUARANTEED");

  const cat = input.connection.category;
  if (cat !== "DOMESTIC" && cat !== "RWA") {
    warnings.push("NON_DOMESTIC");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }
  if (input.solar.topology === "OFF_GRID") {
    warnings.push("OFF_GRID");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }
  if (!input.solar.dcr || !input.solar.almm) {
    warnings.push(!input.solar.dcr ? "NON_DCR" : "NON_ALMM");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }
  if (input.connection.ownership === "TENANT_NO_NOC") {
    warnings.push("TENANT_NO_NOC");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }
  if (input.connection.priorSubsidy) {
    warnings.push("PRIOR_SUBSIDY");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
  }

  let cfa = 0;
  let eligibleKw = kwp;
  if (cat === "RWA") {
    if (input.connection.rwaIndividualKw > 0) {
      warnings.push("RWA_HAS_INDIVIDUAL");
      return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, gbi: 0, warnings };
    }
    const maxByHomes = (input.connection.households ?? 0) * c.rwaKwPerHome;
    eligibleKw = Math.min(kwp, maxByHomes, c.rwaMaxKw);
    cfa = eligibleKw * (isSpecial ? c.rwaSpecialPerKw : c.rwaPerKw);
  } else {
    const first2 = Math.min(kwp, 2) * c.first2PerKw;
    const third = Math.min(Math.max(kwp - 2, 0), 1) * c.thirdPerKw;
    const base = Math.min(c.cap, first2 + third);
    cfa = isSpecial ? Math.min(c.specialCap, base * c.specialMult) : base;
  }

  // State top-up
  let topup = 0;
  let gbi = 0;
  if (input.finance.state) {
    const st = input.location.state;
    if (st === "DL") {
      const dl = CONSTANTS.topups.DL;
      gbi = dl.residentialGbi;
      if (cat === "RWA") topup = eligibleKw * dl.rwaPerKw;
      else {
        const raw = Math.min(dl.cap, Math.min(kwp, dl.maxKw) * dl.perKw);
        topup = dl.limitToCostMinusCfa ? Math.max(0, Math.min(raw, quotePreGst - cfa)) : raw;
      }
    } else if (st === "UP" && cat === "DOMESTIC") {
      const up = CONSTANTS.topups.UP;
      topup = Math.min(up.cap, Math.min(kwp, up.maxKw) * up.perKw);
    } else if (st === "TN" && cat === "DOMESTIC") {
      const tn = CONSTANTS.topups.TN;
      const band = tn.bands.find(([kw]) => kwp <= kw) ?? tn.bands[tn.bands.length - 1];
      topup = band ? band[1] : tn.cap;
      warnings.push("STATE_TOPUP_CONSUMER_LIMIT_100K");
    } else if (st === "RJ") {
      warnings.push("STATE_TOPUP_LOW_CONFIDENCE");
    } else if (st === "MP") {
      warnings.push("STATE_TOPUP_UNAVAILABLE");
    }
  }

  return { cfa: Math.round(cfa), topup: Math.round(topup), total: Math.round(cfa + topup), eligibleKw, gbi, warnings };
}

export function estimateOnGridMidInr(kwp: number): number {
  const tbl = CONSTANTS.onGridMidInr as Record<string, number>;
  const keys = Object.keys(tbl).map(Number).sort((a, b) => a - b);
  if (kwp <= keys[0]) return (tbl[String(keys[0])] / keys[0]) * kwp;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (kwp <= b) return tbl[String(a)] + ((kwp - a) / (b - a)) * (tbl[String(b)] - tbl[String(a)]);
  }
  const last = keys[keys.length - 1];
  return (tbl[String(last)] / last) * kwp;
}

export function calcIrr(cashflows: number[]): number | null {
  let lo = -0.5, hi = 2.0;
  const npv = (r: number) => cashflows.reduce((s, cf, t) => s + cf / Math.pow(1 + r, t), 0);
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) * 0.5;
    if (npv(mid) > 0) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) * 0.5) * 100;
}

export interface CashflowResult {
  invoice: GstBreakdown;
  subsidy: SubsidyResult;
  deemedApproved: boolean;
  netCapex: number;
  paybackY: number | null;
  irrPct: number | null;
  npv: number;
  roiX: number | null;
  opex: { enabled: boolean; cfa: 0; ppaRate: number; discomRate: number; year1Saving: number; tenureSaving: number };
  taxDep: number;
  itc: number;
  warnings: string[];
}

export function runIndiaCashflow(params: {
  input: Input;
  pack: DiscomPack;
  kwp: number;
  yearKwh: number;
  annualSavingY1: number;
  discomAvgRate: number;
  batteryAddInr?: number;
  capexMult?: number;
}): CashflowResult {
  const { input, pack, kwp, yearKwh, annualSavingY1, discomAvgRate } = params;
  const warnings: string[] = [];
  if (pack.meta && input.asOf > pack.meta.until) warnings.push("DATA_STALE");

  const deemedApproved = kwp <= pack.metering.deemedKw;
  const batAdd = params.batteryAddInr ?? 0;
  const baseMid = input.solar.quotePreGst
    ?? (input.solar.quoteGross ? backCalcPreGst(input.solar.quoteGross, input.finance.gstComposite) : undefined)
    ?? (input.epc?.pricePerW ? kwp * 1000 * input.epc.pricePerW : estimateOnGridMidInr(kwp) * (params.capexMult ?? 1));
  const preGst = baseMid + batAdd;
  const meterFee = input.connection.includeMeterFee
    ? (input.connection.phase === 3 ? pack.metering.meterFee.p3 : pack.metering.meterFee.p1)
    : 0;
  const invoice = calcCompositeGst(preGst, meterFee, input.finance.gstComposite);
  const subsidy = calcSubsidy(input, kwp, baseMid);
  warnings.push(...subsidy.warnings);

  const isCI = input.connection.category === "COMMERCIAL_LT" || input.connection.category === "INDUSTRIAL_HT";
  const taxDep = isCI && input.finance.ciTaxBenefit ? preGst * (CONSTANTS.finance.ciAdPct / 100) * 0.25 : 0;
  const itc = isCI && input.finance.ciTaxBenefit ? invoice.gst : 0;
  const netCapex = Math.max(0, invoice.gross - subsidy.total - taxDep - itc);

  const deg = input.finance.degradationPct / 100;
  const esc = input.finance.tariffEscPct / 100;
  const disc = input.finance.discountPct / 100;
  const yrs = input.finance.years;
  const flows = [-netCapex];
  let cum = -netCapex;
  let paybackY: number | null = null;
  let npv = -netCapex;
  let totalNominal = 0;

  for (let y = 1; y <= yrs; y++) {
    const f = annualSavingY1 * Math.pow(1 - deg, y - 1) * Math.pow(1 + esc, y - 1);
    flows.push(f);
    totalNominal += f;
    npv += f / Math.pow(1 + disc, y);
    if (paybackY === null && cum < 0 && cum + f >= 0) paybackY = y - 1 + (-cum) / f;
    cum += f;
  }

  const ppaRate = input.finance.ppaRate;
  const opexEnabled = input.finance.model === "OPEX" || input.finance.model === "BOTH";
  const y1OpexSave = Math.max(0, (discomAvgRate - ppaRate) * yearKwh);
  let tenureSaving = 0;
  for (let y = 1; y <= input.finance.ppaYears; y++) {
    const dRate = discomAvgRate * Math.pow(1 + esc, y - 1);
    const pRate = ppaRate * Math.pow(1 + input.finance.ppaEscPct / 100, y - 1);
    tenureSaving += (dRate - pRate) * yearKwh * Math.pow(1 - deg, y - 1);
  }

  return {
    invoice,
    subsidy,
    deemedApproved,
    netCapex,
    paybackY,
    irrPct: calcIrr(flows),
    npv,
    roiX: netCapex > 0 ? totalNominal / netCapex : null,
    opex: {
      enabled: opexEnabled,
      cfa: 0,
      ppaRate,
      discomRate: discomAvgRate,
      year1Saving: opexEnabled ? y1OpexSave : 0,
      tenureSaving: opexEnabled ? tenureSaving : 0,
    },
    taxDep,
    itc,
    warnings: Array.from(new Set(warnings)),
  };
}
