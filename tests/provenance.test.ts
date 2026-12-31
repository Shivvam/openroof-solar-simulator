import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  classifyUrlTier,
  verifyProvenanceManifest,
  type ProvenanceManifest,
} from "../scripts/verify-data.js";

const ROOT = path.resolve(__dirname, "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data/provenance.json"), "utf8"),
) as ProvenanceManifest;

describe("Data provenance & authenticity verification", () => {
  it("matches every active data file and ref/constants.json with canonical SHA-256", () => {
    const res = verifyProvenanceManifest(manifest, { rootDir: ROOT, asOf: "2026-12-29" });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("rejects tampered SHA-256 hash drift", () => {
    const bad: ProvenanceManifest = {
      ...manifest,
      entries: manifest.entries.map((e, i) => (i === 0 ? { ...e, sha256: "0".repeat(64) } : e)),
    };
    const res = verifyProvenanceManifest(bad, { rootDir: ROOT });
    expect(res.ok).toBe(false);
    expect(res.errors.some((x) => x.startsWith("HASH_MISMATCH"))).toBe(true);
  });

  it("rejects Tier-1 spoof on a non-statutory domain", () => {
    expect(classifyUrlTier("https://mperc.in/order.pdf")).toBe(1);
    expect(classifyUrlTier("https://globalsolaratlas.info/map")).toBe(2);
    expect(classifyUrlTier("https://randomblog.example/tariff")).toBe(3);

    const bad: ProvenanceManifest = {
      ...manifest,
      entries: manifest.entries.map((e, i) =>
        i === 0 ? { ...e, sources: [{ url: "https://randomblog.example/fake", tier: 1, label: "Fake" }] } : e,
      ),
    };
    const res = verifyProvenanceManifest(bad, { rootDir: ROOT });
    expect(res.ok).toBe(false);
    expect(res.errors.some((x) => x.startsWith("TIER_SPOOF"))).toBe(true);
  });

  it("blocks seoIndexable when entry is not Tier-1 HIGH FINAL", () => {
    const bad: ProvenanceManifest = {
      ...manifest,
      entries: manifest.entries.map((e) =>
        e.path === "data/discoms/MP/MPMKVVCL.json" ? { ...e, seoIndexable: true } : e,
      ),
    };
    const res = verifyProvenanceManifest(bad, { rootDir: ROOT });
    expect(res.ok).toBe(false);
    expect(res.errors.some((x) => x.startsWith("SEO_INDEX_GATE_VIOLATION"))).toBe(true);
  });
});
