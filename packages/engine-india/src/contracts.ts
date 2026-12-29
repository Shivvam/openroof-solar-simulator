import { z } from "zod";
import { TOTAL_STEPS } from "./constants.js";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDateTime = z.string().min(10);

export const MetaSchema = z.object({
  vintage: isoDate,
  from: isoDate,
  until: isoDate,
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  citation: z.string().min(1),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
});

export const LocationSchema = z.object({
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  state: z.string().regex(/^[A-Z]{2}$/),
  city: z.string().min(1),
  district: z.string().optional(),
  discomId: z.string().min(1),
  lat: z.number().min(6).max(38).optional(),
  lon: z.number().min(68).max(98).optional(),
  climate: z.enum(["HOT_DRY", "WARM_HUMID", "COMPOSITE", "TEMPERATE", "COLD_HILL"]).optional(),
});

export const ConnectionSchema = z.object({
  category: z.enum(["DOMESTIC", "RWA", "COMMERCIAL_LT", "INDUSTRIAL_HT"]).default("DOMESTIC"),
  phase: z.union([z.literal(1), z.literal(3)]).default(1),
  sanctionedKw: z.number().min(0.5).max(500).default(3),
  ownership: z.enum(["OWNER", "CO_OWNER", "TENANT_NOC", "TENANT_NO_NOC"]).default("OWNER"),
  smartMeter: z.boolean().default(false),
  households: z.number().int().min(1).optional(),
  rwaIndividualKw: z.number().min(0).default(0),
  metering: z.enum(["AUTO", "NET", "NET_BILLING", "GROSS", "VIRTUAL"]).default("AUTO"),
  priorSubsidy: z.boolean().default(false),
  includeMeterFee: z.boolean().default(true),
  exportFeePerKwh: z.number().min(0).default(0),
  demandPerKwMonth: z.number().min(0).default(0),
});

export const AppliancesSchema = z.object({
  ac15t: z.number().int().min(0).max(15).default(1),
  acUse: z.enum(["NIGHT", "AFTERNOON_NIGHT", "DAY", "PRECOOL", "MINIMAL"]).default("NIGHT"),
  ev2w: z.number().int().min(0).default(0),
  ev4w: z.number().int().min(0).default(0),
  evKwhYr: z.number().min(0).default(0),
  evKw: z.union([z.literal(3.3), z.literal(7.4), z.literal(11)]).default(7.4),
  evWindow: z.enum(["EVENING", "NIGHT", "SOLAR", "TOD"]).default("NIGHT"),
  v2hKwh: z.number().min(0).default(0),
  geysers: z.number().int().min(0).default(1),
  geyserDiverter: z.boolean().default(false),
  pumpHp: z.number().min(0).default(0.5),
  pumpSolar: z.boolean().default(false),
});

export const OutageSchema = z.object({
  hoursPerDay: z.number().min(0).max(16).default(1),
  bias: z.enum(["EVENING", "DAY", "UNIFORM"]).default("EVENING"),
  criticalPct: z.number().min(10).max(100).default(45),
  criticalAc: z.boolean().default(false),
  vollPerKwh: z.number().min(0).default(0),
  seed: z.number().int().default(1),
});

export const ConsumptionSchema = z.object({
  mode: z.enum(["BILL_BRACKET", "PRESET", "MONTHLY_KWH", "MONTHLY_INR", "KWH_12", "METER_FILE"]).default("PRESET"),
  bracket: z.enum(["LT1500", "1500_2500", "2500_4000", "4000_8000", "GT8000"]).optional(),
  preset: z.enum(["LOW_150", "AVG_300", "AC_600", "VILLA_1000", "SME_1500"]).optional(),
  monthlyKwh: z.number().min(0).optional(),
  monthlyInr: z.number().min(0).optional(),
  kwh12: z.array(z.number().min(0)).length(12).optional(),
  interval: z.array(z.number().min(0)).length(TOTAL_STEPS).optional(),
  appliances: AppliancesSchema.optional(),
  outage: OutageSchema.optional(),
});

export const SolarSchema = z.object({
  sizing: z.enum(["FROM_BILL", "KWP", "PANELS"]).default("FROM_BILL"),
  offsetPct: z.number().min(20).max(120).default(100),
  kwp: z.number().min(0).max(500).optional(),
  panelW: z.union([z.literal(400), z.literal(540), z.literal(550), z.literal(600), z.literal(610)]).default(550),
  panels: z.number().int().min(1).optional(),
  tech: z.enum(["PERC", "TOPCON", "NTYPE"]).default("TOPCON"),
  roundPanels: z.boolean().default(true),
  roof: z.enum(["RCC", "SHED", "PERGOLA", "GROUND"]).default("RCC"),
  roofSqm: z.number().positive().optional(),
  roofMult: z.number().min(1.15).max(1.6).default(1.35),
  topology: z.enum(["ON_GRID", "HYBRID", "OFF_GRID"]).default("ON_GRID"),
  dcr: z.boolean().default(true),
  almm: z.boolean().default(true),
  facing: z.enum(["S", "SE", "SW", "EW", "FLAT"]).default("S"),
  tilt: z.number().min(0).max(45).optional(),
  shadePct: z.number().min(0).max(50).default(5),
  wiringPct: z.number().min(1).max(10).default(3),
  cleaning: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "SEASONAL"]).default("BIWEEKLY"),
  quotePreGst: z.number().positive().optional(),
  quoteGross: z.number().positive().optional(),
});

export const BatterySchema = z.object({
  sweep: z.boolean().default(true),
  kwh: z.number().min(0).max(100).optional(),
  chemistry: z.enum(["LFP", "LEAD"]).default("LFP"),
  strategy: z.enum(["SELF", "TOD", "BACKUP", "PEAK"]).default("SELF"),
  reservePct: z.number().min(10).max(80).default(20),
  replacesUps: z.boolean().default(true),
});

export const SetupBSchema = z.object({
  kwp: z.number().min(0).max(500).default(5),
  kwh: z.number().min(0).max(100).default(5.12),
  topology: z.enum(["ON_GRID", "HYBRID", "OFF_GRID"]).default("HYBRID"),
});

export const FinanceSchema = z.object({
  model: z.enum(["CAPEX", "OPEX", "BOTH"]).default("CAPEX"),
  funding: z.enum(["CASH", "JANSAMARTH", "SBI", "DELHI_ULA"]).default("CASH"),
  central: z.boolean().default(true),
  state: z.boolean().default(true),
  gstComposite: z.boolean().default(true),
  ciTaxBenefit: z.boolean().default(false),
  loanPct: z.number().min(0).max(30).default(7),
  loanMonths: z.number().int().min(12).max(120).default(60),
  degradationPct: z.number().min(0).max(5).default(0.6),
  tariffEscPct: z.number().min(0).max(15).default(4),
  discountPct: z.number().min(0).max(20).default(7.5),
  years: z.number().int().min(10).max(25).default(25),
  ppaRate: z.number().min(0).default(4.5),
  ppaEscPct: z.number().min(0).max(15).default(2),
  ppaYears: z.number().int().min(5).max(25).default(15),
});

export const EpcSchema = z.object({
  company: z.string().optional(),
  logoUrl: z.string().optional(),
  accent: z.string().optional(),
  rep: z.string().optional(),
  whatsapp: z.string().optional(),
  customer: z.string().optional(),
  pricePerW: z.number().min(25).max(120).optional(),
  marginPct: z.number().min(5).max(35).default(13),
  contingencyPct: z.number().min(0).max(15).default(7.5),
  engineerPack: z.boolean().default(true),
});

export const InputSchema = z.object({
  persona: z.enum(["HOMEOWNER", "EPC_PRO"]).default("HOMEOWNER"),
  asOf: isoDate,
  applicationDate: isoDate.optional(),
  installSubmitDate: isoDate.optional(),
  location: LocationSchema,
  connection: ConnectionSchema.default({}),
  consumption: ConsumptionSchema.default({}),
  solar: SolarSchema.default({}),
  battery: BatterySchema.default({}),
  setupB: SetupBSchema.optional(),
  finance: FinanceSchema.default({}),
  epc: EpcSchema.optional(),
  telemetry: z.object({ settings: z.boolean().default(false), profile: z.boolean().default(false) }).optional(),
}).transform((v) => ({
  ...v,
  applicationDate: v.applicationDate ?? v.asOf,
  installSubmitDate: v.installSubmitDate ?? v.asOf,
}));

export const BomItemSchema = z.object({
  item: z.string(),
  spec: z.string(),
  qty: z.number().positive(),
  unit: z.string(),
});

export const OutputSchema = z.object({
  meta: z.object({
    id: z.string(),
    generatedAt: isoDateTime,
    vintage: isoDate,
    tariffRef: z.string(),
    confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
    warnings: z.array(z.string()),
  }),
  layout: z.object({
    panels: z.number().int().min(0),
    panelW: z.number().positive(),
    kwp: z.number().min(0),
    inverterKva: z.number().min(0),
    glassSqm: z.number().min(0),
    roofSqm: z.number().min(0),
    roofSqft: z.number().min(0),
    strings: z.number().int().min(0),
    perString: z.number().int().min(0),
    stringVoc: z.number().min(0),
    rows: z.number().int().min(0),
    cols: z.number().int().min(0),
  }),
  generation: z.object({
    yearKwh: z.number(),
    yieldPerKwp: z.number(),
    pr: z.number(),
    monthKwh: z.array(z.number()).length(12),
    lossPct: z.object({
      temperature: z.number(),
      soiling: z.number(),
      shading: z.number(),
      wiring: z.number(),
      inverter: z.number(),
      outage: z.number(),
    }),
    trees: z.number(),
    co2t25: z.number(),
  }),
  money: z.object({
    invoice: z.object({
      preGst: z.number(), equipBase: z.number(), gst5: z.number(),
      serviceBase: z.number(), gst18: z.number(), gst: z.number(),
      effectivePct: z.number(), meterFee: z.number(), gross: z.number(),
    }),
    capex: z.object({
      cfa: z.number(), topup: z.number(), net: z.number(),
      paybackY: z.number().nullable(), irrPct: z.number().nullable(),
      npv: z.number(), roiX: z.number().nullable(),
      split: z.object({ energy: z.number(), export: z.number(), taxDep: z.number(), itc: z.number() }),
    }),
    opex: z.object({
      enabled: z.boolean(), cfa: z.literal(0), ppaRate: z.number(),
      discomRate: z.number(), year1Saving: z.number(), tenureSaving: z.number(),
    }),
    battery: z.object({
      included: z.boolean(), chemistry: z.enum(["LFP", "LEAD"]), kwh: z.number(),
      addInr: z.number(), outageHoursServed: z.number(),
      verdictBill: z.enum(["YES", "MAYBE", "NO"]),
      verdictResilience: z.enum(["YES", "MAYBE", "NO"]),
    }),
    epc: z.object({
      modules: z.number(), inverters: z.number(), structure: z.number(),
      margin: z.number(), contingency: z.number(),
    }).optional(),
  }),
  bom: z.object({
    disclaimer: z.string(),
    structural: z.array(BomItemSchema),
    electrical: z.array(BomItemSchema),
  }),
  artifacts: z.object({
    salesPdf: z.string().optional(),
    engineerPdf: z.string().optional(),
    scenarioUrl: z.string(),
    whatsappUrl: z.string(),
  }),
});

export type InputRaw = z.input<typeof InputSchema>;
export type Input = z.output<typeof InputSchema>;
export type Output = z.infer<typeof OutputSchema>;
export type Meta = z.infer<typeof MetaSchema>;
export type BomItem = z.infer<typeof BomItemSchema>;
