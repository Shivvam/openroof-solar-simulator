import { CONSTANTS_V2, type UniversalDiscomPack } from "@india-solar/engine";
import subsidyData from "../../data/subsidy.json" with { type: "json" };
import electricalData from "../../data/catalog/electrical.json" with { type: "json" };
import pricesData from "../../data/catalog/prices.json" with { type: "json" };
import { DISCOM_ANCHORS_V2, UNIVERSAL_DISCOM_PACKS } from "./v2DiscomRegistry.js";

export const SUBSIDY_V2_META = subsidyData;
export const ELECTRICAL_CATALOG_V2 = electricalData;
export const PRICES_CATALOG_V2 = pricesData;

export interface StateTopupRow {
  code: string;
  label: string;
  status: "Active" | "Opt-in / Pending GR" | "Central only";
  detail: string;
}

export function getStateTopupRows(): StateTopupRow[] {
  const t = CONSTANTS_V2.topups as Record<string, Record<string, unknown>>;
  return [
    { code: "DL", label: "Delhi", status: "Active", detail: `₹${Number(t.DL.perKw).toLocaleString("en-IN")}/kW up to ${t.DL.maxKw} kW (cap ₹${Number(t.DL.cap).toLocaleString("en-IN")}); RWA ₹${Number(t.DL.rwaPerKw).toLocaleString("en-IN")}/kW` },
    { code: "UP", label: "Uttar Pradesh", status: "Active", detail: `₹${Number(t.UP.perKw).toLocaleString("en-IN")}/kW up to ${t.UP.maxKw} kW (cap ₹${Number(t.UP.cap).toLocaleString("en-IN")})` },
    { code: "TN", label: "Tamil Nadu", status: "Active", detail: `₹5,000 (1 kW) / ₹10,000 (2 kW) / ₹22,000 (3 kW); first ${Number(t.TN.consumerLimit).toLocaleString("en-IN")} homes` },
    { code: "GJ", label: "Gujarat", status: "Opt-in / Pending GR", detail: `Oct 2026: ${t.GJ.generalSharePct}% general / ${t.GJ.scStSharePct}% SC-ST share cap strictly ≤${t.GJ.maxKwHardCliff} kWp cliff (pending GEDA GR)` },
    { code: "BR", label: "Bihar", status: "Opt-in / Pending GR", detail: `Aug 2026: ₹${Number(t.BR.perKw).toLocaleString("en-IN")}/kW cap ₹${Number(t.BR.cap).toLocaleString("en-IN")} (first 5L homes; pending primary GR)` },
    { code: "MH", label: "Maharashtra", status: "Opt-in / Pending GR", detail: `SMART: 1 kW for <${t.MH.maxMonthlyKwh} kWh/mo homes (₹10k–₹17.5k/kW); general = central only` },
    { code: "RJ", label: "Rajasthan", status: "Opt-in / Pending GR", detail: `Flat ₹${Number(t.RJ.flat).toLocaleString("en-IN")} (≥${t.RJ.minKw} kW, Mukhyamantri Nishulk Bijli)` },
    { code: "WB", label: "West Bengal", status: "Opt-in / Pending GR", detail: `₹${Number(t.WB.perKw).toLocaleString("en-IN")}/kW cap ₹${Number(t.WB.cap).toLocaleString("en-IN")} (SC/ST households only)` },
    { code: "MP", label: "MP, KA, KL, TG, AP, PB, UK, HP", status: "Central only", detail: "Confirmed no active general state top-up; central PM Surya Ghar subsidy applies" },
  ];
}

export function formatArchetypeLabel(u: UniversalDiscomPack): string {
  const eMap: Record<string, string> = {
    TELESCOPIC: "Telescopic slabs",
    FLAT: "Flat rate",
    NON_TELESCOPIC: "Non-telescopic slabs",
    CONSUMPTION_GROUP: "Consumption-group re-rating",
    HYBRID_TELESCOPIC_CLIFF: "Telescopic → non-telescopic cliff",
  };
  const fMap: Record<string, string> = {
    FLAT_BY_PHASE: "Flat by phase",
    PER_KW_FLAT: "Per-kW flat",
    PER_KW_BANDED: "Per-kW load bands",
    FLAT_BY_LOAD_BAND: "Flat by load band",
    CONSUMPTION_BANDED: "Consumption-banded fixed",
    DEEMED_LOAD_PER_UNIT: "Deemed-load fixed (>150 u)",
  };
  return `${eMap[u.energyModel.mode] ?? u.energyModel.mode} · ${fMap[u.fixedModel.mode] ?? u.fixedModel.mode}`;
}

export function formatSurchargeSummary(u: UniversalDiscomPack): string {
  if (u.surcharges.length === 0) return "None listed";
  return u.surcharges.map((s) => {
    if (s.basis === "CONSUMPTION_BANDED_FLAT") return `${s.code} (banded flat ₹)`;
    if (s.value === null) return `${s.code}: Pending (blocked)`;
    const unit = s.basis === "PERCENT_OF_ENERGY_PLUS_FIXED" ? "%" : " ₹/kWh";
    return `${s.code} ${s.value}${unit}${s.dynamicMonthly ? " (monthly)" : ""}`;
  }).join(" · ");
}

export function formatDutySummary(u: UniversalDiscomPack): string {
  const d = u.dutyModel;
  if (d.mode === "NONE") return "None (0%)";
  if (d.mode === "PER_KWH") return `₹${(d.ratePerKwh ?? 0).toFixed(2)}/kWh`;
  if (d.mode === "TIERED_PERCENT" && d.tiers) {
    return d.tiers.map((t) => `${t.ratePct}% (${t.from}–${t.to ?? "+"} u)`).join(", ");
  }
  const base = d.mode === "PERCENT_OF_ENERGY_PLUS_FIXED"
    ? (d.includeSurcharges ? "Energy + Fixed + Surcharges" : "Energy + Fixed")
    : "Energy only";
  return `${d.ratePct ?? 0}% on ${base}${d.ruralRatePct !== undefined && d.ruralRatePct !== null ? ` (rural ${d.ruralRatePct}%)` : ""}`;
}

export function getDiscomAnchorCity(discomId: string): string | null {
  return DISCOM_ANCHORS_V2[discomId]?.city ?? null;
}

export function isDiscomBlocked(u: UniversalDiscomPack): boolean {
  return u.surcharges.some((s) => s.value === null);
}

export function getAllV2DiscomsSorted(): UniversalDiscomPack[] {
  return Object.values(UNIVERSAL_DISCOM_PACKS)
    .sort((a, b) => a.state.localeCompare(b.state) || a.id.localeCompare(b.id));
}

export function getModuleInfo(panelW: number) {
  const mods = electricalData.modules as Record<string, {
    brand: string; model: string; series: string;
    almmListI: boolean; almmList1ModelId: string | null;
    almmList2CellOrigin: string; dcrEligible: boolean;
    datasheetUrl: string; confidence: string;
  }>;
  return mods[String(panelW)] ?? null;
}

export function getInverterInfo(kva: number, topology: string) {
  const list = topology === "ON_GRID" ? electricalData.inverters : electricalData.hybridInverters;
  return list.find((i) => i.kva >= kva) ?? list[list.length - 1];
}

export function getMatchingBatteryRefs(kwh: number) {
  if (kwh <= 0) return [];
  const exact = pricesData.lfpBatteryPacks.filter((m) => Math.abs(m.kwh - kwh) < 0.25);
  return exact.length > 0
    ? exact
    : [...pricesData.lfpBatteryPacks].sort((a, b) => Math.abs(a.kwh - kwh) - Math.abs(b.kwh - kwh)).slice(0, 2);
}

export function formatPriceBasis(gstInclusive: boolean | null, basis?: string): string {
  if (gstInclusive === true || basis === "INCL_GST") return "incl. GST";
  if (gstInclusive === false || basis === "PRE_GST") return "pre-GST";
  return "GST unverified";
}
