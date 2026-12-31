import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MetaSchema, DiscomPackSchema, DiscomPackV2Schema } from "@india-solar/engine";
import {
  ALL_STATES_UTS,
  canonicalJson,
  mergeByTier,
  snapshotEnvelope,
  validatePincodeBatch,
  validateTariffGate,
  validateClimateRow,
  validatePriceEntry,
  validateVendorRow,
  validateDemandBatch,
  SubsidyDataSchema,
} from "../src/index.js";

const ROOT = path.resolve(__dirname, "../../..");
const fixt = DiscomPackSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/discom-fixt.json"), "utf8")));

function walkJson(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkJson(p));
    else if (e.name.endsWith(".json")) out.push(p);
  }
  return out;
}

describe("P5 data pipeline", () => {
  it("P5-SCHEMA: every data file validates and has Meta", () => {
    const files = walkJson(path.join(ROOT, "data"));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const f of files) {
      const obj = JSON.parse(fs.readFileSync(f, "utf8"));
      expect(MetaSchema.safeParse(obj.meta).success, f).toBe(true);
      if (f.endsWith("subsidy.json")) expect(SubsidyDataSchema.safeParse(obj).success).toBe(true);
      if (f.includes("/discoms/v2/")) expect(DiscomPackV2Schema.safeParse(obj).success, f).toBe(true);
      else if (f.includes("/discoms/")) expect(DiscomPackSchema.safeParse(obj).success, f).toBe(true);
    }
  });

  it("P5-GATES: one bad fixture per gate is rejected", () => {
    // pincodes: missing states/UTs
    const badPin = ALL_STATES_UTS.slice(0, 10).map((s, i) => ({
      meta: fixt.meta, pincode: `${1 + (i % 8)}00001`, city: "X", district: "X", state: s,
      lat: 20, lon: 78, climate: "COMPOSITE", tier: "TIER_2", discomIds: ["A", "B"],
      defaultDiscom: "A", needsChoice: false, deemedKw: 10, meterFee: { p1: 0, p3: 0 }, capexMult: 1,
    }));
    expect(validatePincodeBatch(badPin).ok).toBe(false);
    // tariff: slab gap
    expect(validateTariffGate({ pack: { ...fixt, slabs: [{ from: 0, to: 100, rate: 4 }, { from: 120, to: null, rate: 8 }] } }).ok).toBe(false);
    // tariff: dual extraction diff triggers human review
    const diff = validateTariffGate({ pack: fixt, secondExtraction: { slabRates: [4, 8.5, 10], meterFeeP1: 4000 } });
    expect(diff.ok).toBe(false);
    expect(diff.humanReview).toBe(true);
    // subsidy: missing citation
    expect(SubsidyDataSchema.safeParse({ meta: fixt.meta, endDate: { value: "2027-03-31", citation: "" } }).success).toBe(false);
    // climate: yield out of range + monsoon fail
    expect(validateClimateRow({ meta: fixt.meta, yieldPerKwp: 900, aprMayDaily: 4, julAugDaily: 5 }).ok).toBe(false);
    // prices: MRP / LFP out of band
    expect(validatePriceEntry({ meta: fixt.meta, isMrp: true, isBundledCombo: false, gstInclusive: false, lfp512Inr: 200000 }).ok).toBe(false);
    // vendors: deactivated
    expect(validateVendorRow({ meta: fixt.meta, deactivated: true, state: "MP", city: "Bhopal", pincodes: ["462016"] }).ok).toBe(false);
    // demand: partial week
    expect(validateDemandBatch({ meta: fixt.meta, partialWeekDropped: false, anchorTerm: null }).ok).toBe(false);
  });

  it("P5-TIER: Tier-3 value cannot replace Tier-1", () => {
    const t1: { meta: import("@india-solar/engine").Meta; val: number } = { meta: { ...fixt.meta!, tier: 1 }, val: 100 };
    const t3: { meta: import("@india-solar/engine").Meta; val: number } = { meta: { ...fixt.meta!, tier: 3 }, val: 999 };
    const res = mergeByTier(t1, t3);
    expect(res.accepted).toBe(false);
    expect(res.value.val).toBe(100);
  });

  it("P5-DRAFT: draft order is rejected", () => {
    const r = validateTariffGate({ pack: { ...fixt, status: "DRAFT" } });
    expect(r.ok).toBe(false);
    expect(r.errors).toContain("DRAFT_ORDER_REJECTED");
  });

  it("P5-IDEM: same snapshot -> identical bytes", () => {
    const s1 = snapshotEnvelope({ b: 2, a: 1 }, "https://example.invalid/order", "2026-12-29T00:00:00Z");
    const s2 = snapshotEnvelope({ a: 1, b: 2 }, "https://example.invalid/order", "2026-12-29T00:00:00Z");
    expect(s1.body).toBe(s2.body);
    expect(s1.sha256).toBe(s2.sha256);
    expect(canonicalJson({ z: 1, a: 2 })).toBe(canonicalJson({ a: 2, z: 1 }));
  });
});
