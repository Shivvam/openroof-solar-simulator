import crypto from "node:crypto";
import { z } from "zod";
import {
  DiscomPackSchema,
  PincodeSchema,
  MetaSchema,
  calcMonthlyBill,
  type DiscomPack,
  type Meta,
} from "@india-solar/engine";

export const ALL_STATES_UTS = [
  "AN","AP","AR","AS","BR","CH","CG","DN","DL","GA","GJ","HR","HP","JK","JH","KA",
  "KL","LA","LD","MP","MH","MN","ML","MZ","NL","OD","PY","PB","RJ","SK","TN","TG",
  "TR","UP","UK","WB",
] as const; // 36 states/UTs (post-DNH&DD merger = 28 states + 8 UTs)

export const sha256 = (data: string | Buffer) =>
  crypto.createHash("sha256").update(data).digest("hex");

export function canonicalJson(obj: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as Record<string, unknown>).sort()) {
        out[k] = sort((v as Record<string, unknown>)[k]);
      }
      return out;
    }
    return v;
  };
  return JSON.stringify(sort(obj), null, 2) + "\n";
}

export function snapshotEnvelope<T>(payload: T, sourceUrl: string, capturedAt: string) {
  const body = canonicalJson(payload);
  return { sourceUrl, capturedAt, sha256: sha256(body), body };
}

export function mergeByTier<T extends { meta: Meta }>(existing: T | null, incoming: T): { accepted: boolean; value: T; reason?: string } {
  if (!existing) return { accepted: true, value: incoming };
  // Tier 1 statutory > Tier 2 science > Tier 3 vendor/blog; lower number wins
  if (incoming.meta.tier > existing.meta.tier) {
    return { accepted: false, value: existing, reason: `TIER_REJECTED: Tier-${incoming.meta.tier} cannot override Tier-${existing.meta.tier}` };
  }
  return { accepted: true, value: incoming };
}

export function validatePincodeBatch(rows: unknown[], prevPincodes: string[] = []): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const parsed: z.infer<typeof PincodeSchema>[] = [];
  for (const r of rows) {
    const res = PincodeSchema.safeParse(r);
    if (!res.success) { errors.push(`PINCODE_SCHEMA: ${res.error.issues[0]?.message}`); continue; }
    if (!res.data.meta) errors.push(`MISSING_META: ${res.data.pincode}`);
    if (res.data.discomIds.length > 1 && !res.data.needsChoice) {
      errors.push(`NEEDS_CHOICE_REQUIRED: ${res.data.pincode}`);
    }
    parsed.push(res.data);
  }
  const states = new Set(parsed.map((p) => p.state));
  if (states.size < 36) errors.push(`STATE_COUNT: got ${states.size}, expected 36`);
  const curCodes = new Set(parsed.map((p) => p.pincode));
  for (const old of prevPincodes) {
    if (!curCodes.has(old)) errors.push(`DROPPED_PINCODE: ${old}`);
  }
  return { ok: errors.length === 0, errors };
}

export interface TariffGateInput {
  pack: DiscomPack;
  secondExtraction?: { slabRates: (number | null)[]; meterFeeP1: number };
  officialBills?: { u150: number; u350: number; u700: number };
}

export function validateTariffGate(inp: TariffGateInput): { ok: boolean; humanReview: boolean; errors: string[] } {
  const errors: string[] = [];
  let humanReview = false;
  const res = DiscomPackSchema.safeParse(inp.pack);
  if (!res.success) return { ok: false, humanReview, errors: [`TARIFF_SCHEMA: ${res.error.issues[0]?.message}`] };
  const p = res.data;
  if (!p.meta) errors.push("MISSING_META");
  if (/draft|proposed|petition/i.test(p.status) || /draft/i.test(p.tariffRef)) {
    errors.push("DRAFT_ORDER_REJECTED");
  }
  // Contiguous slabs
  for (let i = 1; i < p.slabs.length; i++) {
    if (p.slabs[i - 1].to === null || p.slabs[i].from !== p.slabs[i - 1].to) {
      errors.push(`SLAB_GAP: ${p.slabs[i - 1].to} -> ${p.slabs[i].from}`);
    }
  }
  // Dual extraction check
  if (inp.secondExtraction) {
    for (let i = 0; i < p.slabs.length; i++) {
      const a = p.slabs[i].rate;
      const b = inp.secondExtraction.slabRates[i];
      if (a !== null && b !== null && b !== undefined && Math.abs(a - b) > 0.01) {
        humanReview = true;
        errors.push(`EXTRACTION_RATE_DIFF: slab ${i} (${a} vs ${b})`);
      }
    }
    if (Math.abs(p.metering.meterFee.p1 - inp.secondExtraction.meterFeeP1) > 50) {
      humanReview = true;
      errors.push(`EXTRACTION_FEE_DIFF: ${p.metering.meterFee.p1} vs ${inp.secondExtraction.meterFeeP1}`);
    }
  }
  // Official calculator cross-check within 3%
  if (inp.officialBills && p.slabs.every((s) => s.rate !== null)) {
    for (const [u, exp] of [[150, inp.officialBills.u150], [350, inp.officialBills.u350], [700, inp.officialBills.u700]] as const) {
      const got = calcMonthlyBill({ pack: p, importKwh: u }).totalInr;
      if (exp > 0 && Math.abs(got - exp) / exp > 0.03) {
        errors.push(`BILL_MISMATCH_${u}: got ${got.toFixed(1)}, expected ${exp}`);
      }
    }
  }
  return { ok: errors.length === 0, humanReview, errors };
}

export const SubsidyDataSchema = z.object({
  meta: MetaSchema,
  endDate: z.object({ value: z.string(), citation: z.string().min(1) }),
  applicationCap: z.object({ value: z.number().positive(), citation: z.string().min(1) }),
  pauseWindow: z.object({ from: z.string(), until: z.string(), citation: z.string().min(1) }),
  extension: z.object({ ordered: z.boolean(), until: z.string().nullable(), citation: z.string().min(1) }),
});

export function validateClimateRow(row: {
  meta?: Meta;
  yieldPerKwp: number;
  aprMayDaily: number;
  julAugDaily: number;
  novDecDaily?: number;
  northeastMonsoonCoast?: boolean;
}) {
  const errors: string[] = [];
  if (!row.meta || !MetaSchema.safeParse(row.meta).success) errors.push("MISSING_META");
  if (row.yieldPerKwp < 1100 || row.yieldPerKwp > 1900) errors.push(`YIELD_OUT_OF_RANGE: ${row.yieldPerKwp}`);
  if (row.northeastMonsoonCoast) {
    if (row.novDecDaily !== undefined && row.novDecDaily >= row.aprMayDaily) errors.push("NE_MONSOON_CHECK_FAILED");
  } else if (row.julAugDaily >= row.aprMayDaily) {
    errors.push("MONSOON_CHECK_FAILED");
  }
  return { ok: errors.length === 0, errors };
}

export function validatePriceEntry(row: { meta?: Meta; isMrp: boolean; isBundledCombo: boolean; gstInclusive: boolean; lfp512Inr?: number }) {
  const errors: string[] = [];
  if (!row.meta || !MetaSchema.safeParse(row.meta).success) errors.push("MISSING_META");
  if (row.isMrp) errors.push("MRP_NOT_SELLING_PRICE");
  if (row.isBundledCombo) errors.push("UNBUNDLE_COMBO_REQUIRED");
  if (typeof row.gstInclusive !== "boolean") errors.push("GST_FLAG_REQUIRED");
  if (row.lfp512Inr !== undefined && (row.lfp512Inr < 50000 || row.lfp512Inr > 150000)) {
    errors.push(`LFP_PRICE_BAND: ${row.lfp512Inr}`);
  }
  return { ok: errors.length === 0, errors };
}

export function validateVendorRow(row: { meta?: Meta; deactivated: boolean; state: string; city: string; pincodes: string[] }) {
  const errors: string[] = [];
  if (!row.meta || !MetaSchema.safeParse(row.meta).success) errors.push("MISSING_META");
  if (row.deactivated) errors.push("DEACTIVATED_VENDOR");
  if (!row.state || !row.city || row.pincodes.length === 0) errors.push("VENDOR_LOCATION_MISSING");
  return { ok: errors.length === 0, errors };
}

export function validateDemandBatch(row: { meta?: Meta; partialWeekDropped: boolean; anchorTerm: string | null }) {
  const errors: string[] = [];
  if (!row.meta || !MetaSchema.safeParse(row.meta).success) errors.push("MISSING_META");
  if (!row.partialWeekDropped) errors.push("PARTIAL_WEEK_PRESENT");
  if (!row.anchorTerm) errors.push("ANCHOR_TERM_MISSING");
  return { ok: errors.length === 0, errors };
}
