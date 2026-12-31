import { z } from "zod";
import rawV2 from "../../../../ref/constants_v2.json" with { type: "json" };

export const CONSTANTS_V2 = rawV2;

export type ProvenanceTier =
  | "TIER_1_STATUTORY"
  | "TIER_2_EMPIRICAL"
  | "TIER_3_HEURISTIC"
  | "USER_OVERRIDE"
  | "UNVERIFIED_GAP";

export interface ProvenanceBadge {
  field: string;
  tier: ProvenanceTier;
  sourceRef: string;
  vintageDate: string;
  editable: boolean;
}

export type StructureType = "STANDARD_TILT" | "FLUSH_TIN" | "ELEVATED_2M" | "PERGOLA_HEAVY";
export type AreaType = "URBAN" | "RURAL";
export type AcType = "INVERTER" | "FIXED_SPEED";
export type BatteryCoupling = "DC_HYBRID" | "AC_RETROFIT";
export type InvoiceMode = "SPLIT_INVOICE" | "COMPOSITE_DSIC";
export type OmMode = "DIY" | "AMC" | "NONE";
export type MonsoonRegime = "SW_JUN_SEP" | "NE_OCT_DEC" | "HIMALAYAN";
export type LoadClimateZone = "NORTH_CENTRAL_PLAINS" | "HOT_DRY" | "COASTAL_HUMID" | "HIMALAYAN_COLD";

export interface TariffScheduleV2 {
  fixedChargeModel:
    | { type: "FLAT_PHASE"; p1: number; p3: number }
    | { type: "PER_KW_SANCTIONED"; ratePerKw: number; minInr?: number }
    | { type: "UNIT_BANDED"; bands: Array<{ maxKwh: number; inr: number }> }
    | {
        type: "DEEMED_LOAD_MP";
        flatBands: Array<{ maxKwh: number; inr: number }>;
        aboveKwh: number;
        unitsPer01Kw: number;
        slabRatesPer01Kw: Array<{ maxKwh: number; inr: number }>;
      }
    | { type: "DEMAND_KVAH"; ratePerKva: number; minBillingDemandPct: number };
  slabStructure:
    | { mode: "TELESCOPIC"; slabs: Array<{ maxKwh: number | null; rate: number }> }
    | {
        mode: "CONSUMPTION_GROUP";
        groups: Array<{ maxCycleKwh: number | null; slabs: Array<{ maxKwh: number | null; rate: number }> }>;
      };
  fppas: { mode: "INR_PER_KWH" | "PCT_ENERGY" | "PCT_ENERGY_PLUS_FIXED"; value: number };
  wheelingInrPerKwh: number;
  electricityDuty:
    | { mode: "FLAT_PCT"; pct: number; base: "ENERGY" | "ENERGY_FPPA" | "ENERGY_FPPA_FIXED" }
    | { mode: "TIERED_UNIT_PCT"; tiers: Array<{ maxKwh: number | null; pct: number }>; base: "ENERGY" | "ENERGY_FPPA" }
    | { mode: "PAISE_PER_KWH"; rate: number };
  todSlots?: Array<{ startHr: number; endHr: number; mult: number; appliesTo: "IMPORT" | "BOTH" }>;
  subsidyCliff?: {
    basis: "NET_BILLED" | "GROSS_INCL_SOLAR";
    rules: Array<{ maxKwh: number; type: "FREE_PCT" | "CAP_BILL_INR" | "FREE_FIRST_N"; value: number; capInr?: number }>;
  };
}

export interface TariffPackV2 extends TariffScheduleV2 {
  discomId: string;
  state: string;
  orderRef: string;
  effectiveFrom: string;
  validUntil?: string;
  billingCycleMonths: 1 | 2;
  areaVariants?: { URBAN: TariffScheduleV2; RURAL: TariffScheduleV2 };
  metering: {
    mode: "NET" | "NET_BILLING" | "GROSS" | "VIRTUAL";
    settlement: "MONTHLY" | "BIMONTHLY" | "QUARTERLY" | "ANNUAL";
    exportRate: number;
    vnmRatio?: number;
  };
  meterFees: { appFee: number; labTestFee: number; p1Hardware: number; p3Hardware: number; hardwareGstPct: number };
  maxSolarToSanctionedRatio: number;
  ceigThresholdKw: number;
  dtCapacityLimitPct: number;
}

export const InputSchemaV2 = z.object({
  persona: z.enum(["HOMEOWNER", "EPC_PRO"]).default("HOMEOWNER"),
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default("2026-12-30"),
  location: z.object({
    pincode: z.string().regex(/^[1-9]\d{5}$/),
    state: z.string().regex(/^[A-Z]{2}$/),
    city: z.string().min(1),
    discomId: z.string().min(1),
    lat: z.number().min(6).max(38).optional(),
    lon: z.number().min(68).max(98).optional(),
    tier: z.enum(["TIER_1", "TIER_2", "TIER_3_RURAL", "HILL_ISLAND_SPECIAL"]).default("TIER_2"),
  }),
  connection: z.object({
    category: z.enum(["DOMESTIC", "RWA", "COMMERCIAL_LT", "INDUSTRIAL_HT"]).default("DOMESTIC"),
    areaType: z.enum(["URBAN", "RURAL"]).default("URBAN"),
    phase: z.union([z.literal(1), z.literal(3)]).default(1),
    sanctionedKw: z.number().min(0.5).max(500).default(3),
    contractDemandKva: z.number().min(5).max(2500).optional(),
    powerFactor: z.number().min(0.7).max(1.0).default(0.95),
    billingCycle: z.enum(["MONTHLY", "BIMONTHLY"]).optional(),
    ownership: z.enum(["OWNER", "TENANT_NOC", "TENANT_NO_NOC"]).default("OWNER"),
    priorSubsidy: z.boolean().default(false),
    households: z.number().int().min(0).default(0),
    rwaIndividualKw: z.number().min(0).default(0),
    includeMeterFee: z.boolean().default(true),
  }).default({}),
  consumption: z.object({
    mode: z.enum(["BILL_BRACKET", "PRESET", "MONTHLY_KWH", "MONTHLY_INR", "KWH_12", "METER_FILE"]).default("MONTHLY_KWH"),
    bracket: z.enum(["LT1500", "1500_2500", "2500_4000", "4000_8000", "GT8000"]).default("2500_4000"),
    preset: z.enum(["LOW_150", "AVG_300", "AC_600", "VILLA_1000", "SME_1500"]).default("AVG_300"),
    monthlyKwh: z.number().min(0).max(50000).default(400),
    monthlyInr: z.number().min(0).max(500000).optional(),
    kwh12: z.array(z.number().min(0)).length(12).optional(),
    interval: z.array(z.number().min(0)).length(35040).optional(),
    appliances: z.object({
      ac15t: z.number().int().min(0).max(30).default(1),
      acType: z.enum(["INVERTER", "FIXED_SPEED"]).default("INVERTER"),
      acOnBackup: z.boolean().default(false),
      acDailyHrsSummer: z.number().min(0).max(24).optional(),
      ev4w: z.number().int().min(0).max(10).default(0),
      ev2w: z.number().int().min(0).max(10).default(0),
      evKw: z.number().min(0.5).max(22).default(3.3),
      evKwhYr: z.number().min(0).default(0),
      evWindow: z.enum(["EVENING", "SOLAR", "TOD", "NIGHT"]).default("NIGHT"),
      geysers: z.number().int().min(0).max(10).default(0),
      geyserDiverter: z.boolean().default(false),
      deferrableKwhDay: z.number().min(0).max(20).default(1.5),
    }).default({}),
    outage: z.object({
      hoursPerDay: z.number().min(0).max(12).default(2),
      criticalPct: z.number().min(10).max(100).default(45),
      bias: z.enum(["EVENING", "DAY", "RANDOM"]).default("EVENING"),
      seed: z.number().int().default(1),
      vollPerKwh: z.number().min(0).default(0),
    }).default({}),
  }).default({}),
  solar: z.object({
    sizing: z.enum(["FROM_BILL", "KWP", "PANELS"]).default("FROM_BILL"),
    offsetPct: z.number().min(10).max(120).default(100),
    kwp: z.number().min(0).max(500).default(3),
    panels: z.number().int().min(0).max(1000).optional(),
    panelW: z.union([z.literal(400), z.literal(540), z.literal(550), z.literal(600), z.literal(610)]).default(550),
    tiltDeg: z.number().min(0).max(45).optional(),
    azimuthDeg: z.number().min(0).max(360).default(180),
    structureType: z.enum(["STANDARD_TILT", "FLUSH_TIN", "ELEVATED_2M", "PERGOLA_HEAVY"]).default("STANDARD_TILT"),
    topology: z.enum(["ON_GRID", "HYBRID", "OFF_GRID"]).default("HYBRID"),
    tech: z.enum(["PERC", "TOPCON", "NTYPE"]).default("TOPCON"),
    cleaning: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "SEASONAL"]).default("BIWEEKLY"),
    shadePct: z.number().min(0).max(60).default(5),
    wiringPct: z.number().min(0).max(15).default(3),
    roofMult: z.number().min(1.0).max(2.5).default(1.35),
    dcr: z.boolean().default(true),
    almm: z.boolean().default(true),
    giveItUpSubsidy: z.boolean().default(false),
    quotePreGst: z.number().positive().optional(),
    quoteGross: z.number().positive().optional(),
  }).default({}),
  battery: z.object({
    chemistry: z.enum(["LFP", "LEAD"]).default("LFP"),
    kwh: z.number().min(0).max(200).default(5.12),
    coupling: z.enum(["DC_HYBRID", "AC_RETROFIT"]).default("DC_HYBRID"),
    invoiceMode: z.enum(["SPLIT_INVOICE", "COMPOSITE_DSIC"]).default("SPLIT_INVOICE"),
    strategy: z.enum(["SELF", "TOD", "BACKUP", "PEAK"]).default("SELF"),
    reservePct: z.number().min(0).max(100).default(20),
    sweep: z.boolean().default(true),
    customPackPreGstInr: z.number().positive().optional(),
  }).default({}),
  finance: z.object({
    model: z.enum(["CAPEX", "OPEX", "BOTH"]).default("CAPEX"),
    central: z.boolean().default(true),
    state: z.boolean().default(true),
    customStateSubsidyInr: z.number().min(0).optional(),
    applyOptInTopup: z.boolean().default(false),
    ciTaxBenefit: z.boolean().default(false),
    ciPutToUseHalfYear: z.boolean().default(false),
    ciTaxRatePct: z.number().min(0).max(50).default(25.168),
    ciClaimItc: z.boolean().default(true),
    omMode: z.enum(["DIY", "AMC", "NONE"]).default("AMC"),
    customOmY1Inr: z.number().min(0).optional(),
    includeReplacements: z.boolean().default(true),
    bessReplCostFactor: z.number().min(0.2).max(1.5).optional(),
    degradationPct: z.number().min(0).max(3).default(0.6),
    tariffEscPct: z.number().min(0).max(15).default(4.0),
    discountPct: z.number().min(0).max(25).optional(),
    years: z.number().int().min(1).max(35).default(25),
    ppaRate: z.number().min(0).default(4.5),
    ppaEscPct: z.number().min(0).max(10).default(2.0),
    ppaYears: z.number().int().min(1).max(30).default(15),
  }).default({}),
  epc: z.object({
    company: z.string().optional(),
    rep: z.string().optional(),
    customer: z.string().optional(),
    pricePerW: z.number().min(15).max(150).optional(),
    marginPct: z.number().min(0).max(50).optional(),
    contingencyPct: z.number().min(0).max(30).optional(),
    nonDcrDiscountPct: z.number().min(0).max(0.3).default(0.08),
  }).optional(),
});

export type InputV2 = z.infer<typeof InputSchemaV2>;
export type InputRawV2 = z.input<typeof InputSchemaV2>;
