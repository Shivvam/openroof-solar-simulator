import { z } from "zod";
import { CONSTANTS } from "./constants.js";
import { MetaSchema, InputSchema, type Input, type InputRaw } from "./contracts.js";

export const SlabSchema = z.object({
  from: z.number().min(0),
  to: z.number().nullable(),
  rate: z.number().min(0).max(20).nullable(),
});

export const TodBlockSchema = z.object({
  block: z.enum(["SOLAR", "NORMAL", "PEAK", "OFFPEAK"]),
  from: z.number().int().min(0).max(23),
  to: z.number().int().min(0).max(24),
  mult: z.number().positive().optional(),
  adderInr: z.number().optional(),
});

export function validateTod(tod: z.infer<typeof TodBlockSchema>[], isResidential: boolean): void {
  for (const b of tod) {
    if (b.block === "SOLAR" && b.mult !== undefined && b.mult > CONSTANTS.tod.solarMaxMult) {
      throw new Error(`TOD_INVALID: solar mult ${b.mult} > ${CONSTANTS.tod.solarMaxMult}`);
    }
    const minPeak = isResidential ? CONSTANTS.tod.peakMinMultRes : CONSTANTS.tod.peakMinMultCI;
    if (b.block === "PEAK" && b.mult !== undefined && b.mult < minPeak) {
      throw new Error(`TOD_INVALID: peak mult ${b.mult} < ${minPeak}`);
    }
  }
}

export const DiscomPackSchema = z.object({
  meta: MetaSchema.optional(),
  id: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  state: z.string().regex(/^[A-Z]{2}$/),
  regulator: z.string().min(1),
  tariffRef: z.string().min(1),
  status: z.string().min(1),
  cycle: z.enum(["MONTHLY", "BIMONTHLY"]),
  fixed: z.object({ p1: z.number().min(0).max(1500), p3: z.number().min(0).max(1500) }),
  slabs: z.array(SlabSchema).min(1),
  fppa: z.number().default(0),
  dutyPct: z.number().min(0).max(50).default(0),
  freeUnits: z.object({
    kwh: z.number().min(0),
    basis: z.enum(["GROSS_INCL_SOLAR", "IMPORT_ONLY"]),
    cliff: z.boolean().default(true),
    partialMaxKwh: z.number().optional(),
    partialCapInr: z.number().optional(),
  }).optional(),
  tod: z.array(TodBlockSchema).optional(),
  metering: z.object({
    domestic: z.enum(["NET", "NET_BILLING", "GROSS", "VIRTUAL"]),
    ci: z.enum(["NET", "NET_BILLING", "GROSS", "VIRTUAL"]),
    settlement: z.enum(["MONTHLY", "ANNUAL", "QUARTERLY"]),
    capRule: z.string(),
    deemedKw: z.number().min(0),
    dtCapPct: z.number().min(0).max(100),
    exportRate: z.number().min(0),
    meterFee: z.object({ p1: z.number().min(0).max(25000), p3: z.number().min(0).max(25000) }),
    networkFee: z.object({ overPctDemand: z.number(), perKwh: z.number() }).optional(),
    vnm: z.boolean(),
  }),
});

export const PincodeSchema = z.object({
  meta: MetaSchema.optional(),
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  city: z.string().min(1),
  district: z.string().min(1),
  state: z.string().regex(/^[A-Z]{2}$/),
  lat: z.number().min(6).max(38),
  lon: z.number().min(68).max(98),
  climate: z.enum(["HOT_DRY", "WARM_HUMID", "COMPOSITE", "TEMPERATE", "COLD_HILL"]),
  tier: z.enum(["TIER_1", "TIER_2", "TIER_3_RURAL", "HILL_ISLAND_SPECIAL"]),
  sunHours: z.number().positive().optional(),
  yieldPerKwp: z.number().min(800).max(2200).optional(),
  soilingPct: z.number().min(0).max(40).optional(),
  peakC: z.number().optional(),
  discomIds: z.array(z.string()).min(1),
  defaultDiscom: z.string().min(1),
  needsChoice: z.boolean(),
  deemedKw: z.number().min(0),
  meterFee: z.object({ p1: z.number().min(0), p3: z.number().min(0) }),
  capexMult: z.number().positive(),
  monthGhi: z.array(z.number()).length(12).optional(),
  monthTempC: z.array(z.number()).length(12).optional(),
});

export type DiscomPack = z.infer<typeof DiscomPackSchema>;
export type Pincode = z.infer<typeof PincodeSchema>;

export function assertCompleteTariff(pack: DiscomPack): void {
  for (const s of pack.slabs) {
    if (s.rate === null || s.rate === undefined) {
      throw new Error(`TARIFF_INCOMPLETE: ${pack.id} slab ${s.from}-${s.to ?? "inf"} has null rate`);
    }
  }
}

export function stripForUrl(input: InputRaw | Input): Record<string, unknown> {
  const parsed = InputSchema.parse(input);
  const { telemetry: _t, epc: _e, ...rest } = parsed;
  const consumption = { ...rest.consumption };
  delete consumption.interval;
  const epcSafe = _e
    ? { pricePerW: _e.pricePerW, marginPct: _e.marginPct, contingencyPct: _e.contingencyPct, engineerPack: _e.engineerPack }
    : undefined;
  return { ...rest, consumption, ...(epcSafe ? { epc: epcSafe } : {}) };
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64: string): string {
  const pad = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeInputToUrl(input: InputRaw | Input): string {
  const safe = stripForUrl(input);
  return toBase64Url(JSON.stringify(safe));
}

export function decodeInputFromUrl(token: string): Input {
  const json = JSON.parse(fromBase64Url(token));
  if (json?.consumption) delete json.consumption.interval;
  if (json?.epc) {
    delete json.epc.company;
    delete json.epc.rep;
    delete json.epc.whatsapp;
    delete json.epc.customer;
    delete json.epc.logoUrl;
  }
  delete json?.telemetry;
  return InputSchema.parse(json);
}

export function exportJsonSchemas() {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "IndiaSolarSimContracts",
    definitions: {
      Input: { type: "object", required: ["asOf", "location"], description: "Validated by InputSchema (Zod)" },
      Output: { type: "object", required: ["meta", "layout", "generation", "money", "bom", "artifacts"] },
      DiscomPack: { type: "object", required: ["id", "state", "regulator", "tariffRef", "slabs", "metering"] },
      Pincode: { type: "object", required: ["pincode", "city", "state", "discomIds", "defaultDiscom"] },
    },
  };
}
