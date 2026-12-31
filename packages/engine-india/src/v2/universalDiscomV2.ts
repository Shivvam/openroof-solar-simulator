import { z } from "zod";

export const DiscomPackV2MetaSchema = z.object({
  vintage: z.string(),
  from: z.string(),
  until: z.string(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  citation: z.string().min(1),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
});

const SlabItem = z.object({ from: z.number().min(0), to: z.number().nullable(), rate: z.number().min(0).nullable() });

export const DiscomPackV2Schema = z.object({
  meta: DiscomPackV2MetaSchema,
  id: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  state: z.string().regex(/^[A-Z]{2}$/),
  regulator: z.string().min(1),
  tariffRef: z.string().min(1),
  status: z.string().min(1),
  cycle: z.enum(["MONTHLY", "BIMONTHLY"]),
  variants: z.array(z.enum(["URBAN", "RURAL"])).default(["URBAN"]),
  defaultVariant: z.enum(["URBAN", "RURAL"]).default("URBAN"),
  energyModel: z.object({
    mode: z.enum(["TELESCOPIC", "FLAT", "NON_TELESCOPIC", "CONSUMPTION_GROUP", "HYBRID_TELESCOPIC_CLIFF"]),
    wheelingIncludedInSlabs: z.boolean().default(true),
    wheelingPerKwh: z.number().min(0).default(0),
    slabs: z.array(SlabItem).optional(),
    ruralSlabs: z.array(SlabItem).optional(),
    groups: z.array(z.object({
      maxCycleUnits: z.number().nullable(),
      groupCode: z.string(),
      mode: z.enum(["TELESCOPIC", "NON_TELESCOPIC"]),
      slabs: z.array(SlabItem),
    })).optional(),
  }),
  fixedModel: z.object({
    mode: z.enum(["FLAT_BY_PHASE", "PER_KW_FLAT", "PER_KW_BANDED", "FLAT_BY_LOAD_BAND", "CONSUMPTION_BANDED", "DEEMED_LOAD_PER_UNIT"]),
    flatByPhase: z.object({ p1: z.number().nullable(), p3: z.number().nullable() }).optional(),
    perKwFlat: z.object({
      ratePerKw: z.number(),
      highUsageThresholdUnits: z.number().nullable().optional(),
      highUsageRatePerKw: z.number().nullable().optional(),
    }).optional(),
    loadBands: z.array(z.object({
      minKw: z.number(), maxKw: z.number().nullable(), rate: z.number(), basis: z.enum(["PER_KW", "FLAT_BAND"]),
    })).optional(),
    consumptionBands: z.array(z.object({
      from: z.number(), to: z.number().nullable(), p1: z.number().nullable(), p3: z.number().nullable(),
    })).optional(),
    deemedLoadRule: z.object({
      belowThresholdBands: z.array(z.object({ from: z.number(), to: z.number(), urban: z.number(), rural: z.number() })),
      aboveThresholdUnits: z.number(),
      unitsPerStep: z.number(),
      urbanPerStep: z.number(),
      ruralPerStep: z.number(),
    }).optional(),
  }),
  surcharges: z.array(z.object({
    code: z.string(),
    basis: z.enum(["PERCENT_OF_ENERGY_PLUS_FIXED", "PER_KWH", "CONSUMPTION_BANDED_FLAT"]),
    value: z.number().nullable().optional(),
    bands: z.array(z.object({ from: z.number(), to: z.number().nullable(), amount: z.number() })).optional(),
    dynamicMonthly: z.boolean().default(false),
    vintage: z.string().nullable().optional(),
  })).default([]),
  dutyModel: z.object({
    mode: z.enum(["PERCENT_OF_ENERGY", "PERCENT_OF_ENERGY_PLUS_FIXED", "TIERED_PERCENT", "PER_KWH", "NONE"]),
    basis: z.enum(["ENERGY_ONLY", "ENERGY_PLUS_FIXED"]).optional(),
    ratePct: z.number().nullable().optional(),
    ratePerKwh: z.number().nullable().optional(),
    includeSurcharges: z.boolean().optional(),
    tiers: z.array(z.object({ from: z.number(), to: z.number().nullable(), ratePct: z.number() })).optional(),
    ruralRatePct: z.number().nullable().optional(),
  }),
  freeUnits: z.object({
    enabledByDefault: z.boolean().default(false),
    schemeName: z.string().optional(),
    basis: z.enum(["GROSS_INCL_SOLAR", "IMPORT_ONLY", "PERSONALIZED_AVG_PLUS_10PCT"]),
    fullMaxKwh: z.number().optional(),
    partialMaxKwh: z.number().optional(),
    partialPct: z.number().optional(),
    partialCapInr: z.number().optional(),
    cliff: z.boolean().default(true),
  }).optional(),
  tod: z.array(z.object({
    block: z.string(), from: z.number(), to: z.number(), mult: z.number(), appliesTo: z.string(),
  })).optional(),
  metering: z.object({
    domestic: z.enum(["NET", "NET_BILLING", "GROSS", "VIRTUAL"]),
    ci: z.enum(["NET", "NET_BILLING", "GROSS"]).optional(),
    settlement: z.enum(["ANNUAL", "MONTHLY", "QUARTERLY"]),
    capRule: z.string().optional(),
    deemedKw: z.number().nullable().optional(),
    dtCapPct: z.number().nullable().optional(),
    exportRate: z.number().nullable().optional(),
    networkChargePerKwh: z.number().nullable().optional(),
    solarFixedRebatePerKw: z.number().nullable().optional(),
    fees: z.object({
      applicationFee: z.number().nullable().optional(),
      labTestingFee: z.object({ p1: z.number().nullable(), p3WholeCurrent: z.number().nullable(), p3CtPt: z.number().nullable() }).optional(),
      meterHardwareCost: z.object({ p1: z.number().nullable(), p3WholeCurrent: z.number().nullable(), p3CtPt: z.number().nullable() }).optional(),
    }).optional(),
    vnm: z.boolean().optional(),
  }),
  verificationBenchmarks: z.object({
    assumptions: z.string(),
    kwh150Inr: z.number().nullable(),
    kwh350Inr: z.number().nullable(),
    kwh700Inr: z.number().nullable(),
  }),
});

export type UniversalDiscomPack = z.infer<typeof DiscomPackV2Schema>;

/** Deterministic statutory bill calculator implementing all DiscomPackV2Schema archetypes. */
export function calcUniversalBill(
  pack: UniversalDiscomPack,
  cycleUnits: number,
  opts: { phase?: 1 | 3; sanctionedKw?: number; variant?: "URBAN" | "RURAL" } = {},
): { energy: number; fixed: number; surcharges: number; duty: number; totalInr: number; blocked: boolean } {
  const phase = opts.phase ?? 1;
  const kw = opts.sanctionedKw ?? 2;
  const variant = opts.variant ?? pack.defaultVariant;
  const u = Math.max(0, cycleUnits);

  // Energy
  let energy = 0;
  const em = pack.energyModel;
  const slabsFor = (list: Array<{ from: number; to: number | null; rate: number | null }>, nonTel = false): number => {
    if (nonTel) {
      const hit = list.find((s) => u > s.from && (s.to === null || u <= s.to));
      if (!hit || hit.rate === null) return NaN;
      return u * hit.rate;
    }
    let sum = 0;
    for (const s of list) {
      if (u <= s.from) break;
      if (s.rate === null) return NaN;
      const upper = s.to === null ? u : Math.min(u, s.to);
      sum += Math.max(0, upper - s.from) * s.rate;
    }
    return sum;
  };
  if (em.mode === "CONSUMPTION_GROUP" || em.mode === "HYBRID_TELESCOPIC_CLIFF") {
    const grp = (em.groups ?? []).find((g) => g.maxCycleUnits === null || u <= g.maxCycleUnits);
    energy = grp ? slabsFor(grp.slabs, grp.mode === "NON_TELESCOPIC") : NaN;
  } else if (em.mode === "FLAT") {
    const r = em.slabs?.[0]?.rate;
    energy = r === null || r === undefined ? NaN : u * r;
  } else {
    const list = (variant === "RURAL" && em.ruralSlabs) ? em.ruralSlabs : (em.slabs ?? []);
    energy = slabsFor(list, em.mode === "NON_TELESCOPIC");
  }
  if (!em.wheelingIncludedInSlabs) energy += u * em.wheelingPerKwh;

  // Fixed charge
  let fixed = 0;
  const fm = pack.fixedModel;
  if (fm.mode === "FLAT_BY_PHASE" && fm.flatByPhase) {
    const v = phase === 3 ? fm.flatByPhase.p3 : fm.flatByPhase.p1;
    fixed = v === null ? NaN : v;
  } else if (fm.mode === "PER_KW_FLAT" && fm.perKwFlat) {
    const hi = fm.perKwFlat.highUsageThresholdUnits;
    const rate = hi != null && u > hi && fm.perKwFlat.highUsageRatePerKw != null
      ? fm.perKwFlat.highUsageRatePerKw : fm.perKwFlat.ratePerKw;
    fixed = kw * rate;
  } else if (fm.mode === "PER_KW_BANDED" && fm.loadBands) {
    const b = fm.loadBands.find((x) => kw > x.minKw && (x.maxKw === null || kw <= x.maxKw)) ?? fm.loadBands[0];
    fixed = b ? (b.basis === "PER_KW" ? kw * b.rate : b.rate) : 0;
  } else if (fm.mode === "FLAT_BY_LOAD_BAND" && fm.loadBands) {
    const b = fm.loadBands.find((x) => kw > x.minKw && (x.maxKw === null || kw <= x.maxKw)) ?? fm.loadBands[0];
    fixed = b ? b.rate : 0;
  } else if (fm.mode === "CONSUMPTION_BANDED" && fm.consumptionBands) {
    const b = fm.consumptionBands.find((x) => u > x.from && (x.to === null || u <= x.to)) ?? fm.consumptionBands[0];
    const v = b ? (phase === 3 ? b.p3 : b.p1) : null;
    fixed = v === null ? NaN : v;
  } else if (fm.mode === "DEEMED_LOAD_PER_UNIT" && fm.deemedLoadRule) {
    const r = fm.deemedLoadRule;
    if (u <= r.aboveThresholdUnits) {
      const b = r.belowThresholdBands.find((x) => u <= x.to) ?? r.belowThresholdBands[r.belowThresholdBands.length - 1];
      fixed = b ? (variant === "RURAL" ? b.rural : b.urban) : 0;
    } else {
      fixed = Math.ceil(u / r.unitsPerStep) * (variant === "RURAL" ? r.ruralPerStep : r.urbanPerStep);
    }
  }

  // Surcharges
  let surcharges = 0;
  for (const sc of pack.surcharges) {
    if (sc.basis === "PERCENT_OF_ENERGY_PLUS_FIXED") {
      if (sc.value == null) return { energy, fixed, surcharges: NaN, duty: NaN, totalInr: NaN, blocked: true };
      surcharges += ((energy + fixed) * sc.value) / 100;
    } else if (sc.basis === "PER_KWH") {
      surcharges += u * (sc.value ?? 0);
    } else if (sc.basis === "CONSUMPTION_BANDED_FLAT" && sc.bands) {
      const b = sc.bands.find((x) => u > x.from && (x.to === null || u <= x.to)) ?? sc.bands[0];
      surcharges += b?.amount ?? 0;
    }
  }

  // Electricity Duty
  let duty = 0;
  const dm = pack.dutyModel;
  if (dm.mode === "PERCENT_OF_ENERGY") {
    duty = (energy * (variant === "RURAL" && dm.ruralRatePct != null ? dm.ruralRatePct : (dm.ratePct ?? 0))) / 100;
  } else if (dm.mode === "PERCENT_OF_ENERGY_PLUS_FIXED") {
    const base = energy + fixed + (dm.includeSurcharges ? surcharges : 0);
    duty = (base * (variant === "RURAL" && dm.ruralRatePct != null ? dm.ruralRatePct : (dm.ratePct ?? 0))) / 100;
  } else if (dm.mode === "TIERED_PERCENT" && dm.tiers) {
    const t = dm.tiers.find((x) => x.to === null || u <= x.to) ?? dm.tiers[dm.tiers.length - 1];
    const base = dm.basis === "ENERGY_PLUS_FIXED" ? energy + fixed : energy;
    duty = (base * (t?.ratePct ?? 0)) / 100;
  } else if (dm.mode === "PER_KWH") {
    duty = u * (dm.ratePerKwh ?? 0);
  }

  const totalInr = energy + fixed + surcharges + duty;
  return { energy, fixed, surcharges, duty, totalInr, blocked: Number.isNaN(totalInr) };
}
