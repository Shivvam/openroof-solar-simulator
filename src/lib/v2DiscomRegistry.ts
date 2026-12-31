import { DiscomPackV2Schema, type DiscomPack, type TariffPackV2, type TariffScheduleV2, type UniversalDiscomPack } from "@india-solar/engine";
import brpl from "../../data/discoms/v2/DL/BSES_RAJDHANI.json" with { type: "json" };
import bypl from "../../data/discoms/v2/DL/BSES_YAMUNA.json" with { type: "json" };
import tpddl from "../../data/discoms/v2/DL/TPDDL.json" with { type: "json" };
import ndmc from "../../data/discoms/v2/DL/NDMC.json" with { type: "json" };
import msedcl from "../../data/discoms/v2/MH/MSEDCL.json" with { type: "json" };
import mpmk from "../../data/discoms/v2/MP/MPMKVVCL.json" with { type: "json" };
import mppk from "../../data/discoms/v2/MP/MPPKVVCL.json" with { type: "json" };
import mppoo from "../../data/discoms/v2/MP/MPPooKVVCL.json" with { type: "json" };
import tgsp from "../../data/discoms/v2/TG/TGSPDCL.json" with { type: "json" };
import tgnp from "../../data/discoms/v2/TG/TGNPDCL.json" with { type: "json" };
import bescom from "../../data/discoms/v2/KA/BESCOM.json" with { type: "json" };
import mescom from "../../data/discoms/v2/KA/MESCOM.json" with { type: "json" };
import hescom from "../../data/discoms/v2/KA/HESCOM.json" with { type: "json" };
import gescom from "../../data/discoms/v2/KA/GESCOM.json" with { type: "json" };
import cesc from "../../data/discoms/v2/KA/CESC_MYS.json" with { type: "json" };
import ugvcl from "../../data/discoms/v2/GJ/UGVCL.json" with { type: "json" };
import pgvcl from "../../data/discoms/v2/GJ/PGVCL.json" with { type: "json" };
import mgvcl from "../../data/discoms/v2/GJ/MGVCL.json" with { type: "json" };
import dgvcl from "../../data/discoms/v2/GJ/DGVCL.json" with { type: "json" };
import tnpdcl from "../../data/discoms/v2/TN/TNPDCL.json" with { type: "json" };
import kseb from "../../data/discoms/v2/KL/KSEB.json" with { type: "json" };

export const UNIVERSAL_DISCOM_PACKS: Record<string, UniversalDiscomPack> = Object.fromEntries(
  [brpl, bypl, tpddl, ndmc, msedcl, mpmk, mppk, mppoo, tgsp, tgnp, bescom, mescom, hescom, gescom, cesc, ugvcl, pgvcl, mgvcl, dgvcl, tnpdcl, kseb]
    .map((raw) => {
      const parsed = DiscomPackV2Schema.parse(raw);
      return [parsed.id, parsed];
    }),
);

export const DISCOM_ANCHORS_V2: Record<string, {
  pincode: string; city: string; district: string; lat: number; lon: number;
  climate: "HOT_DRY" | "WARM_HUMID" | "COMPOSITE" | "TEMPERATE" | "COLD_HILL";
  sunHours?: number; yieldPerKwp?: number;
  tier: "TIER_1" | "TIER_2" | "TIER_3_RURAL" | "HILL_ISLAND_SPECIAL";
  capexMult: number;
}> = {
  MPMKVVCL: { pincode: "462016", city: "Bhopal", district: "Bhopal", lat: 23.2189, lon: 77.4226, climate: "COMPOSITE", sunHours: 5.16, yieldPerKwp: 1598, tier: "TIER_2", capexMult: 1.0 },
  MPPKVVCL: { pincode: "452001", city: "Indore", district: "Indore", lat: 22.7196, lon: 75.8577, climate: "COMPOSITE", tier: "TIER_2", capexMult: 1.0 },
  MPPooKVVCL: { pincode: "482001", city: "Jabalpur", district: "Jabalpur", lat: 23.1815, lon: 79.9864, climate: "COMPOSITE", tier: "TIER_2", capexMult: 1.0 },
  MSEDCL: { pincode: "411001", city: "Pune", district: "Pune", lat: 18.5204, lon: 73.8567, climate: "HOT_DRY", tier: "TIER_1", capexMult: 1.03 },
  BSES_RAJDHANI: { pincode: "110019", city: "New Delhi", district: "South East Delhi", lat: 28.5497, lon: 77.2529, climate: "COMPOSITE", sunHours: 4.69, yieldPerKwp: 1466, tier: "TIER_1", capexMult: 1.03 },
  BSES_YAMUNA: { pincode: "110032", city: "New Delhi", district: "East Delhi", lat: 28.6816, lon: 77.266, climate: "COMPOSITE", sunHours: 4.69, yieldPerKwp: 1466, tier: "TIER_1", capexMult: 1.03 },
  TPDDL: { pincode: "110009", city: "New Delhi", district: "North West Delhi", lat: 28.6987, lon: 77.2038, climate: "COMPOSITE", sunHours: 4.69, yieldPerKwp: 1466, tier: "TIER_1", capexMult: 1.03 },
  TGSPDCL: { pincode: "500001", city: "Hyderabad", district: "Hyderabad", lat: 17.3845, lon: 78.4665, climate: "HOT_DRY", sunHours: 5.28, yieldPerKwp: 1589, tier: "TIER_1", capexMult: 1.03 },
  TGNPDCL: { pincode: "506001", city: "Warangal", district: "Warangal", lat: 17.9689, lon: 79.5941, climate: "HOT_DRY", tier: "TIER_2", capexMult: 1.0 },
  BESCOM: { pincode: "560001", city: "Bengaluru", district: "Bengaluru Urban", lat: 12.9716, lon: 77.5946, climate: "HOT_DRY", tier: "TIER_1", capexMult: 1.03 },
  MESCOM: { pincode: "575001", city: "Mangaluru", district: "Dakshina Kannada", lat: 12.9141, lon: 74.856, climate: "WARM_HUMID", tier: "TIER_2", capexMult: 1.0 },
  HESCOM: { pincode: "580020", city: "Hubballi", district: "Dharwad", lat: 15.3647, lon: 75.124, climate: "HOT_DRY", tier: "TIER_2", capexMult: 1.0 },
  GESCOM: { pincode: "585101", city: "Kalaburagi", district: "Kalaburagi", lat: 17.3297, lon: 76.8343, climate: "HOT_DRY", tier: "TIER_3_RURAL", capexMult: 1.08 },
  CESC_MYS: { pincode: "570001", city: "Mysuru", district: "Mysuru", lat: 12.2958, lon: 76.6394, climate: "HOT_DRY", tier: "TIER_2", capexMult: 1.0 },
  UGVCL: { pincode: "380001", city: "Ahmedabad", district: "Ahmedabad", lat: 23.0225, lon: 72.5714, climate: "HOT_DRY", tier: "TIER_1", capexMult: 1.03 },
  PGVCL: { pincode: "360001", city: "Rajkot", district: "Rajkot", lat: 22.3039, lon: 70.8022, climate: "HOT_DRY", tier: "TIER_2", capexMult: 1.0 },
  MGVCL: { pincode: "390001", city: "Vadodara", district: "Vadodara", lat: 22.3072, lon: 73.1812, climate: "HOT_DRY", tier: "TIER_2", capexMult: 1.0 },
  DGVCL: { pincode: "395001", city: "Surat", district: "Surat", lat: 21.1702, lon: 72.8311, climate: "WARM_HUMID", tier: "TIER_2", capexMult: 1.0 },
  TNPDCL: { pincode: "600001", city: "Chennai", district: "Chennai", lat: 13.0827, lon: 80.2707, climate: "WARM_HUMID", tier: "TIER_1", capexMult: 1.03 },
  KSEB: { pincode: "695001", city: "Thiruvananthapuram", district: "Thiruvananthapuram", lat: 8.5241, lon: 76.9366, climate: "WARM_HUMID", tier: "TIER_2", capexMult: 1.0 },
};

/** Adapts a UniversalDiscomPack (v2) to the v1 DiscomPack contract for legacy API/PDF callers. */
export function universalToDiscomPack(u: UniversalDiscomPack): DiscomPack {
  const isNdmcBlocked = u.surcharges.some((s) => s.value === null);
  const rawSlabs = u.energyModel.slabs
    ?? u.energyModel.groups?.[u.energyModel.groups.length - 1]?.slabs
    ?? [{ from: 0, to: null, rate: null }];
  const slabs = rawSlabs.map((s) => ({
    from: s.from,
    to: s.to,
    rate: isNdmcBlocked ? null : s.rate,
  }));
  const f1 = u.fixedModel.flatByPhase?.p1 ?? u.fixedModel.loadBands?.[0]?.rate ?? u.fixedModel.deemedLoadRule?.belowThresholdBands[1]?.urban ?? u.fixedModel.perKwFlat?.ratePerKw ?? u.fixedModel.consumptionBands?.[2]?.p1 ?? 100;
  const f3 = u.fixedModel.flatByPhase?.p3 ?? u.fixedModel.loadBands?.[1]?.rate ?? u.fixedModel.deemedLoadRule?.belowThresholdBands[1]?.urban ?? u.fixedModel.perKwFlat?.ratePerKw ?? u.fixedModel.consumptionBands?.[5]?.p3 ?? f1;
  const perKwhSc = u.surcharges.filter((s) => s.basis === "PER_KWH").reduce((a, b) => a + (b.value ?? 0), 0);
  const dutyPct = u.dutyModel.ratePct ?? u.dutyModel.tiers?.[u.dutyModel.tiers.length - 1]?.ratePct ?? 0;
  const fee1 = u.metering.fees?.labTestingFee?.p1 ?? u.metering.fees?.applicationFee ?? 0;
  const fee3 = u.metering.fees?.labTestingFee?.p3WholeCurrent ?? u.metering.fees?.applicationFee ?? fee1;

  return {
    meta: u.meta,
    id: u.id,
    aliases: u.aliases,
    state: u.state,
    regulator: u.regulator,
    tariffRef: u.tariffRef,
    status: u.status,
    cycle: u.cycle,
    fixed: { p1: Math.min(1500, Math.max(0, f1)), p3: Math.min(1500, Math.max(0, f3)) },
    slabs,
    fppa: perKwhSc,
    dutyPct,
    ...(u.freeUnits && u.state === "DL" ? {
      freeUnits: {
        kwh: u.freeUnits.fullMaxKwh ?? 200,
        basis: "GROSS_INCL_SOLAR" as const,
        cliff: u.freeUnits.cliff,
        partialMaxKwh: u.freeUnits.partialMaxKwh,
        partialCapInr: u.freeUnits.partialCapInr,
      },
    } : {}),
    metering: {
      domestic: u.metering.domestic,
      ci: u.metering.ci ?? "NET_BILLING",
      settlement: u.metering.settlement,
      capRule: u.metering.capRule ?? "sanctionedKw",
      deemedKw: u.metering.deemedKw ?? 10,
      dtCapPct: u.metering.dtCapPct ?? 80,
      exportRate: u.metering.exportRate ?? 0,
      meterFee: { p1: fee1, p3: fee3 },
      vnm: u.metering.vnm ?? true,
    },
  };
}

/** Converts a UniversalDiscomPack into TariffPackV2 for the live v2 simulation engine. */
export function universalToTariffPackV2(u: UniversalDiscomPack): TariffPackV2 {
  const fm: TariffScheduleV2["fixedChargeModel"] =
    u.fixedModel.mode === "DEEMED_LOAD_PER_UNIT" && u.fixedModel.deemedLoadRule
      ? {
          type: "DEEMED_LOAD_MP",
          flatBands: u.fixedModel.deemedLoadRule.belowThresholdBands.map((b) => ({ maxKwh: b.to, inr: b.urban })),
          aboveKwh: u.fixedModel.deemedLoadRule.aboveThresholdUnits,
          unitsPer01Kw: u.fixedModel.deemedLoadRule.unitsPerStep,
          slabRatesPer01Kw: [{ maxKwh: 100000, inr: u.fixedModel.deemedLoadRule.urbanPerStep }],
        }
      : u.fixedModel.mode === "PER_KW_FLAT" && u.fixedModel.perKwFlat
        ? { type: "PER_KW_SANCTIONED", ratePerKw: u.fixedModel.perKwFlat.ratePerKw }
        : u.fixedModel.mode === "PER_KW_BANDED" && u.fixedModel.loadBands
          ? { type: "PER_KW_SANCTIONED", ratePerKw: u.fixedModel.loadBands[1]?.rate ?? u.fixedModel.loadBands[0].rate }
          : u.fixedModel.mode === "FLAT_BY_LOAD_BAND" && u.fixedModel.loadBands
            ? { type: "UNIT_BANDED", bands: [{ maxKwh: 100000, inr: u.fixedModel.loadBands[0].rate }] }
            : u.fixedModel.mode === "CONSUMPTION_BANDED" && u.fixedModel.consumptionBands
              ? { type: "UNIT_BANDED", bands: u.fixedModel.consumptionBands.map((b) => ({ maxKwh: b.to ?? 100000, inr: b.p1 ?? 240 })) }
              : { type: "FLAT_PHASE", p1: u.fixedModel.flatByPhase?.p1 ?? 0, p3: u.fixedModel.flatByPhase?.p3 ?? 0 };

  const ss: TariffScheduleV2["slabStructure"] =
    (u.energyModel.mode === "CONSUMPTION_GROUP" || u.energyModel.mode === "HYBRID_TELESCOPIC_CLIFF") && u.energyModel.groups
      ? { mode: "CONSUMPTION_GROUP", groups: u.energyModel.groups.map((g) => ({ maxCycleKwh: g.maxCycleUnits, slabs: g.slabs.map((s) => ({ maxKwh: s.to, rate: s.rate ?? 0 })) })) }
      : { mode: "TELESCOPIC", slabs: (u.energyModel.slabs ?? []).map((s) => ({ maxKwh: s.to, rate: s.rate ?? 0 })) };

  const perKwh = u.surcharges.filter((s) => s.basis === "PER_KWH").reduce((a, b) => a + (b.value ?? 0), 0);
  const pct = u.surcharges.filter((s) => s.basis === "PERCENT_OF_ENERGY_PLUS_FIXED").reduce((a, b) => a + (b.value ?? 0), 0);

  return {
    discomId: u.id, state: u.state, orderRef: u.tariffRef, effectiveFrom: u.meta.from, validUntil: u.meta.until,
    billingCycleMonths: u.cycle === "BIMONTHLY" ? 2 : 1,
    fixedChargeModel: fm,
    slabStructure: ss,
    fppas: pct > 0 ? { mode: "PCT_ENERGY_PLUS_FIXED", value: pct } : { mode: "INR_PER_KWH", value: perKwh },
    wheelingInrPerKwh: u.energyModel.wheelingIncludedInSlabs ? 0 : u.energyModel.wheelingPerKwh,
    electricityDuty: u.dutyModel.mode === "PER_KWH"
      ? { mode: "PAISE_PER_KWH", rate: (u.dutyModel.ratePerKwh ?? 0) * 100 }
      : u.dutyModel.mode === "TIERED_PERCENT" && u.dutyModel.tiers
        ? { mode: "TIERED_UNIT_PCT", tiers: u.dutyModel.tiers.map((t) => ({ maxKwh: t.to, pct: t.ratePct })), base: "ENERGY_FPPA" }
        : { mode: "FLAT_PCT", pct: u.dutyModel.ratePct ?? 0, base: u.dutyModel.mode === "PERCENT_OF_ENERGY_PLUS_FIXED" ? "ENERGY_FPPA_FIXED" : "ENERGY" },
    metering: { mode: u.metering.domestic, settlement: u.metering.settlement, exportRate: u.metering.exportRate ?? 0 },
    meterFees: {
      appFee: u.metering.fees?.applicationFee ?? 0,
      labTestFee: u.metering.fees?.labTestingFee?.p1 ?? 0,
      p1Hardware: u.metering.fees?.meterHardwareCost?.p1 ?? 0,
      p3Hardware: u.metering.fees?.meterHardwareCost?.p3WholeCurrent ?? 0,
      hardwareGstPct: 18,
    },
    maxSolarToSanctionedRatio: u.state === "DL" ? 0.9 : 1.0,
    ceigThresholdKw: u.state === "DL" ? 10 : 50,
    dtCapacityLimitPct: u.metering.dtCapPct ?? 80,
  };
}
