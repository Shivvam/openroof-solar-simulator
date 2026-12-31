import { CONSTANTS_V2, type Output } from "@india-solar/engine";
import pricesCatalog from "../../../data/catalog/prices.json" with { type: "json" };

export interface BatteryRefModel {
  brandModel: string;
  kwh: number;
  priceInr: number;
  gstNote: string;
  confidence: string;
}

export interface BatterySpecSummary {
  included: boolean;
  proposalKind: "Solar Proposal" | "Solar + BESS Proposal";
  chemistry: "LFP" | "LEAD";
  chemistryLabel: string;
  kwh: number;
  usableKwh: number;
  rtePct: number;
  dodPct: number;
  chargeC: number;
  dischargeC: number;
  cycles: number;
  years: number;
  fadePctYr: number;
  maintInrYr: number;
  preGstPriceInr: number;
  gst18Inr: number;
  inclGstInr: number;
  outageHoursServed: number;
  verdictBill: string;
  referenceModels: BatteryRefModel[];
}

export function buildBatterySpecSummary(output: Output): BatterySpecSummary {
  const bat = output.money.battery;
  if (!bat.included || bat.kwh <= 0) {
    return {
      included: false,
      proposalKind: "Solar Proposal",
      chemistry: bat.chemistry,
      chemistryLabel: "None (On-Grid)",
      kwh: 0, usableKwh: 0, rtePct: 0, dodPct: 0, chargeC: 0, dischargeC: 0,
      cycles: 0, years: 0, fadePctYr: 0, maintInrYr: 0,
      preGstPriceInr: 0, gst18Inr: 0, inclGstInr: 0,
      outageHoursServed: 0, verdictBill: bat.verdictBill,
      referenceModels: [],
    };
  }

  const chem: "LFP" | "LEAD" = bat.chemistry === "LEAD" ? "LEAD" : "LFP";
  const spec = CONSTANTS_V2.battery[chem];
  const priceMap = spec.packPreGstInrMid as Record<string, number>;
  const hit = Object.entries(priceMap).find(([k]) => Math.abs(Number(k) - bat.kwh) < 1e-6);
  const preGstPriceInr = hit ? hit[1] : Math.round(bat.addInr / (1 + CONSTANTS_V2.gst.batteryStandaloneRate));
  const gst18Inr = Math.round(preGstPriceInr * CONSTANTS_V2.gst.batteryStandaloneRate);
  const inclGstInr = preGstPriceInr + gst18Inr;
  const usableKwh = Number(((bat.kwh * spec.dodPct) / 100).toFixed(2));

  const catalogList = chem === "LFP" ? pricesCatalog.lfpBatteryPacks : pricesCatalog.leadAcidTubular;
  const exact = catalogList.filter((m) => Math.abs(m.kwh - bat.kwh) < 0.25);
  const picked = exact.length > 0
    ? exact
    : [...catalogList].sort((a, b) => Math.abs(a.kwh - bat.kwh) - Math.abs(b.kwh - bat.kwh)).slice(0, 2);

  const referenceModels: BatteryRefModel[] = picked.map((m) => ({
    brandModel: m.brandModel,
    kwh: m.kwh,
    priceInr: m.priceInr,
    gstNote: m.gstInclusive === true ? "incl. GST" : m.gstInclusive === false ? "excl. GST" : "verify GST",
    confidence: m.confidence,
  }));

  return {
    included: true,
    proposalKind: "Solar + BESS Proposal",
    chemistry: chem,
    chemistryLabel: chem === "LFP" ? "LiFePO4 (LFP) Battery" : "Lead-Acid Tubular Battery",
    kwh: bat.kwh,
    usableKwh,
    rtePct: spec.rtePct,
    dodPct: spec.dodPct,
    chargeC: spec.chargeC,
    dischargeC: spec.dischargeC,
    cycles: spec.cycles,
    years: spec.years,
    fadePctYr: spec.fadePctYr,
    maintInrYr: spec.maintInrYr,
    preGstPriceInr,
    gst18Inr,
    inclGstInr,
    outageHoursServed: bat.outageHoursServed,
    verdictBill: bat.verdictBill,
    referenceModels,
  };
}
