import { CONSTANTS_V2, type InputV2, type InvoiceMode, type TariffPackV2 } from "./contractsV2.js";
import { calcSubsidyV2, calcWdvTaxShieldSchedule, type SubsidyV2Result } from "./subsidyWdvV2.js";
export { calcSubsidyV2, calcWdvTaxShieldSchedule, type SubsidyV2Result } from "./subsidyWdvV2.js";

function interpCurve(table: Record<string, number>, kwp: number): number {
  const entries = Object.entries(table).map(([k, v]) => [Number(k), v] as const).sort((a, b) => a[0] - b[0]);
  if (entries.length === 0) return 0;
  if (kwp <= entries[0][0]) return (entries[0][1] / entries[0][0]) * kwp;
  for (let i = 0; i < entries.length - 1; i++) {
    const [a, va] = entries[i];
    const [b, vb] = entries[i + 1];
    if (kwp <= b) return va + ((kwp - a) / (b - a)) * (vb - va);
  }
  const [last, vLast] = entries[entries.length - 1];
  return (vLast / last) * kwp;
}

export function getBessPreGstPrice(kwh: number, chemistry: "LFP" | "LEAD", customPreGst?: number): number {
  if (kwh <= 0) return 0;
  if (customPreGst !== undefined) return customPreGst;
  const tbl = CONSTANTS_V2.battery[chemistry].packPreGstInrMid as Record<string, number>;
  const hit = Object.entries(tbl).find(([k]) => Math.abs(Number(k) - kwh) < 1e-6);
  if (hit) return hit[1];
  return interpCurve(tbl, kwh);
}

export interface InvoiceV2 {
  pvBasePreGst: number;
  invDeltaPreGst: number;
  structAddPreGst: number;
  bessPreGst: number;
  preGstTotal: number;
  gstSolar: number;
  gstBess: number;
  gstExtraStruct: number;
  gstTotal: number;
  effectiveGstPct: number;
  meterTotal: number;
  gross: number;
  invoiceMode: InvoiceMode;
}

export function calcInvoiceV2(params: {
  input: InputV2;
  pack: TariffPackV2;
  kwp: number;
  batteryKwh: number;
}): InvoiceV2 {
  const { input, pack, kwp } = params;
  const g = CONSTANTS_V2.gst;
  const effMode: InvoiceMode = input.battery.coupling === "AC_RETROFIT" ? "SPLIT_INVOICE" : input.battery.invoiceMode;
  const mult = (CONSTANTS_V2.capexTierMult as Record<string, number>)[input.location.tier] ?? 1;
  const nonDcrDisc = input.solar.dcr ? 0 : (input.epc?.nonDcrDiscountPct ?? CONSTANTS_V2.nonDcrDiscountPct);
  const bessPreGst = input.solar.topology === "ON_GRID"
    ? 0
    : getBessPreGstPrice(params.batteryKwh, input.battery.chemistry, input.battery.customPackPreGstInr);

  let pvBasePreGst = 0;
  let invDeltaPreGst = 0;
  let structAddPreGst = 0;

  if (input.solar.quotePreGst !== undefined) {
    pvBasePreGst = Math.max(0, input.solar.quotePreGst - bessPreGst);
  } else if (input.solar.quoteGross !== undefined) {
    const backed = input.solar.quoteGross / (1 + g.compositeEffective);
    pvBasePreGst = Math.max(0, backed - bessPreGst);
  } else if (input.epc?.pricePerW !== undefined) {
    pvBasePreGst = kwp * 1000 * input.epc.pricePerW;
  } else {
    pvBasePreGst = interpCurve(CONSTANTS_V2.onGridDcrPreGstMidInr as Record<string, number>, kwp) * (1 - nonDcrDisc) * mult;
    invDeltaPreGst = input.solar.topology === "ON_GRID"
      ? 0
      : interpCurve(CONSTANTS_V2.hybridInverterDeltaPreGstInr as Record<string, number>, kwp);
    structAddPreGst = kwp * ((CONSTANTS_V2.structureAdderPreGstPerKw as Record<string, number>)[input.solar.structureType] ?? 0);
  }

  const preGstTotal = pvBasePreGst + invDeltaPreGst + structAddPreGst + bessPreGst;
  let gstSolar = 0, gstBess = 0, gstExtraStruct = 0;
  if (effMode === "SPLIT_INVOICE") {
    const solarKit = pvBasePreGst + invDeltaPreGst + Math.min(0, structAddPreGst);
    gstSolar = solarKit * g.compositeEffective;
    gstBess = bessPreGst * g.batteryStandaloneRate;
    gstExtraStruct = Math.max(0, structAddPreGst) * g.extraStructureRate;
  } else {
    gstSolar = preGstTotal * g.compositeEffective;
  }
  const gstTotal = gstSolar + gstBess + gstExtraStruct;

  const mf = pack.meterFees;
  const hw = input.connection.phase === 3 ? mf.p3Hardware : mf.p1Hardware;
  const meterTotal = input.connection.includeMeterFee ? mf.appFee + mf.labTestFee + hw * (1 + mf.hardwareGstPct / 100) : 0;
  const gross = preGstTotal + gstTotal + meterTotal;

  return {
    pvBasePreGst, invDeltaPreGst, structAddPreGst, bessPreGst, preGstTotal,
    gstSolar, gstBess, gstExtraStruct, gstTotal,
    effectiveGstPct: preGstTotal > 0 ? (gstTotal / preGstTotal) * 100 : 0,
    meterTotal, gross, invoiceMode: effMode,
  };
}

export interface LifecycleCashflowV2 {
  invoice: InvoiceV2;
  subsidy: SubsidyV2Result;
  netCapex: number;
  itc: number;
  taxShieldPv: number;
  bessLifeYrs: number | null;
  omY1Inr: number;
  paybackY: number | null;
  irrPct: number | null;
  npv: number;
  roiX: number | null;
  yearly: Array<{ year: number; savingPv: number; savingBess: number; om: number; replacement: number; taxShield: number; netFlow: number; cumulative: number }>;
  opex: { enabled: boolean; ppaRate: number; discomRate: number; year1Saving: number; tenureSaving: number };
}

function calcIrr80(flows: number[]): number | null {
  let lo = -0.5, hi = 2.0;
  const npvAt = (r: number) => flows.reduce((s, cf, t) => s + cf / Math.pow(1 + r, t), 0);
  if (npvAt(lo) * npvAt(hi) > 0) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) * 0.5;
    if (npvAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) * 0.5) * 100;
}

export function runIndiaCashflowV2(params: {
  input: InputV2;
  pack: TariffPackV2;
  kwp: number;
  batteryKwh: number;
  annualCycles: number;
  yearKwh: number;
  pvSavingY1: number;
  bessSavingY1: number;
  discomAvgRate: number;
  monthlyGrossKwh?: number;
}): LifecycleCashflowV2 {
  const { input, pack, kwp, batteryKwh } = params;
  const lc = CONSTANTS_V2.lifecycle;
  const fin = input.finance;
  const isCI = input.connection.category === "COMMERCIAL_LT" || input.connection.category === "INDUSTRIAL_HT";
  const discPct = fin.discountPct ?? (isCI ? CONSTANTS_V2.finance.discountPctCi : CONSTANTS_V2.finance.discountPctRes);
  const disc = discPct / 100;

  const invoice = calcInvoiceV2({ input, pack, kwp, batteryKwh });
  const subsidy = calcSubsidyV2({ input, kwp, grossInr: invoice.gross, monthlyGrossKwh: params.monthlyGrossKwh });
  const itc = isCI && fin.ciTaxBenefit && fin.ciClaimItc ? invoice.gstTotal : 0;
  const netCapex = Math.max(0, invoice.gross - subsidy.total - itc);

  const wdv = isCI && fin.ciTaxBenefit
    ? calcWdvTaxShieldSchedule({ openingBlock: fin.ciClaimItc ? invoice.preGstTotal : invoice.gross, years: fin.years, taxRatePct: fin.ciTaxRatePct, halfYearFirstYear: fin.ciPutToUseHalfYear, discountPct: discPct })
    : { annualShields: new Array<number>(fin.years).fill(0), pvTotal: 0 };

  const spec = CONSTANTS_V2.battery[input.battery.chemistry];
  const hasBess = input.solar.topology !== "ON_GRID" && batteryKwh > 0;
  const bessLifeYrs = hasBess ? Math.max(1, Math.min(spec.years, Math.floor(spec.cycles / Math.max(1, params.annualCycles)))) : null;
  const replFactor = fin.bessReplCostFactor ?? (input.battery.chemistry === "LFP" ? lc.bessReplRealFactorLfp : lc.bessReplRealFactorLead);
  const invReplTable = input.solar.topology === "ON_GRID" ? lc.stringInvReplPreGstInr : lc.hybridInvReplPreGstInr;
  const invReplCost = interpCurve(invReplTable as Record<string, number>, kwp) * 1.18 + lc.invReplLaborInr;

  const omBaseY1 = fin.customOmY1Inr ?? (fin.omMode === "NONE" ? 0 : fin.omMode === "DIY" ? lc.omDiyInrYr : (kwp <= 3 ? lc.omAmcPreGstInrYr.le3 : kwp <= 5 ? lc.omAmcPreGstInrYr.le5 : kwp <= 10 ? lc.omAmcPreGstInrYr.le10 : kwp * lc.omAmcPreGstInrYr.gt10PerKw));
  const degPv = fin.degradationPct / 100;
  const degBess = spec.fadePctYr / 100;
  const esc = fin.tariffEscPct / 100;
  const omEsc = lc.omEscPct / 100;

  const flows = [-netCapex];
  const yearly: LifecycleCashflowV2["yearly"] = [];
  let cum = -netCapex, npv = -netCapex, totalNom = 0, paybackY: number | null = null;

  for (let y = 1; y <= fin.years; y++) {
    const sPv = params.pvSavingY1 * Math.pow(1 - degPv, y - 1) * Math.pow(1 + esc, y - 1);
    const battAge = bessLifeYrs ? (y - 1) % bessLifeYrs : 0;
    const sBess = hasBess ? params.bessSavingY1 * Math.pow(1 - degBess, battAge) * Math.pow(1 + esc, y - 1) : 0;
    const om = (omBaseY1 + (hasBess ? spec.maintInrYr : 0)) * Math.pow(1 + omEsc, y - 1);
    let repl = 0;
    if (fin.includeReplacements) {
      if (y === lc.invReplYr) repl += invReplCost;
      if (bessLifeYrs && y > 1 && (y - 1) % bessLifeYrs === 0) repl += invoice.bessPreGst * 1.18 * replFactor;
    }
    const ts = wdv.annualShields[y - 1] ?? 0;
    const netFlow = sPv + sBess - om - repl + ts;
    flows.push(netFlow);
    totalNom += netFlow;
    npv += netFlow / Math.pow(1 + disc, y);
    if (paybackY === null && cum < 0 && cum + netFlow >= 0 && netFlow > 0) paybackY = y - 1 + (-cum) / netFlow;
    cum += netFlow;
    yearly.push({ year: y, savingPv: sPv, savingBess: sBess, om, replacement: repl, taxShield: ts, netFlow, cumulative: cum });
  }

  const opexOn = fin.model === "OPEX" || fin.model === "BOTH";
  let tenureSaving = 0;
  for (let y = 1; y <= fin.ppaYears; y++) {
    tenureSaving += (params.discomAvgRate * Math.pow(1 + esc, y - 1) - fin.ppaRate * Math.pow(1 + fin.ppaEscPct / 100, y - 1)) * params.yearKwh * Math.pow(1 - degPv, y - 1);
  }
  return {
    invoice, subsidy, netCapex, itc, taxShieldPv: wdv.pvTotal, bessLifeYrs, omY1Inr: omBaseY1,
    paybackY, irrPct: calcIrr80(flows), npv, roiX: netCapex > 0 ? totalNom / netCapex : null, yearly,
    opex: { enabled: opexOn, ppaRate: fin.ppaRate, discomRate: params.discomAvgRate, year1Saving: opexOn ? Math.max(0, (params.discomAvgRate - fin.ppaRate) * params.yearKwh) : 0, tenureSaving: opexOn ? tenureSaving : 0 },
  };
}
