import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DiscomPackV2Schema, InputSchemaV2, calcSubsidyV2, calcUniversalBill, humanizeWarning } from "@india-solar/engine";
import { validateClimateRow } from "@india-solar/data-pipeline";

const ROOT = path.resolve(__dirname, "..");
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

function listV2Packs(): string[] {
  const base = path.join(ROOT, "data/discoms/v2");
  const out: string[] = [];
  for (const st of fs.readdirSync(base).sort()) {
    for (const f of fs.readdirSync(path.join(base, st)).filter((x) => x.endsWith(".json")).sort()) {
      out.push(`data/discoms/v2/${st}/${f}`);
    }
  }
  return out;
}

describe("data_sources_v2.md verification suite", () => {
  it("loads all 21 P0+P1 DiscomPackV2 files cleanly with zero draft refs", () => {
    const files = listV2Packs();
    expect(files).toHaveLength(21);
    for (const rel of files) {
      const pack = DiscomPackV2Schema.parse(readJson(rel));
      expect(pack.status).not.toMatch(/draft|proposed|petition/i);
      expect(pack.tariffRef).not.toMatch(/draft|proposed|petition/i);
    }
  });

  it("passes ±3% 3-point statutory bill gate across all P0+P1 archetypes", () => {
    const cases: Array<{ rel: string; kw?: number; phase?: 1 | 3; div?: number; exp: [number | null, number | null, number | null] }> = [
      { rel: "data/discoms/v2/DL/BSES_RAJDHANI.json", kw: 3, exp: [760.14, 1815.64, 4598.34] },
      { rel: "data/discoms/v2/MH/MSEDCL.json", kw: 2, phase: 1, exp: [1514.96, 4637.10, 11968.88] },
      { rel: "data/discoms/v2/MH/MSEDCL.json", kw: 2, phase: 3, exp: [1868.76, 4990.90, 12322.68] },
      { rel: "data/discoms/v2/MP/MPMKVVCL.json", kw: 2, exp: [1032.80, 3208.64, 6736.72] },
      { rel: "data/discoms/v2/MP/MPPKVVCL.json", kw: 2, exp: [1032.80, 3208.64, 6736.72] },
      { rel: "data/discoms/v2/MP/MPPooKVVCL.json", kw: 2, exp: [1032.80, 3208.64, 6736.72] },
      { rel: "data/discoms/v2/TG/TGSPDCL.json", kw: 2, exp: [699.00, 2401.00, 5742.00] },
      { rel: "data/discoms/v2/TG/TGNPDCL.json", kw: 2, exp: [699.00, 2401.00, 5742.00] },
      { rel: "data/discoms/v2/KA/BESCOM.json", kw: 2, exp: [1327.80, 2662.20, 4997.40] },
      { rel: "data/discoms/v2/GJ/UGVCL.json", kw: 2, exp: [1067.20, 2722.05, 5829.35] },
      { rel: "data/discoms/v2/TN/TNPDCL.json", kw: 2, div: 2, exp: [235.00, 1912.50, 5745.00] },
      { rel: "data/discoms/v2/KL/KSEB.json", kw: 2, exp: [817.25, null, 7394.00] },
    ];
    for (const c of cases) {
      const pack = DiscomPackV2Schema.parse(readJson(c.rel));
      const div = c.div ?? 1;
      for (const [idx, u] of ([150, 350, 700] as const).entries()) {
        const target = c.exp[idx];
        const r = calcUniversalBill(pack, u * div, { phase: c.phase ?? 1, sanctionedKw: c.kw ?? 2 });
        if (target === null) {
          expect(r.blocked).toBe(true);
        } else {
          expect(r.blocked).toBe(false);
          const got = r.totalInr / div;
          expect(Math.abs(got - target) / target).toBeLessThanOrEqual(0.03);
        }
      }
    }
    const ndmc = DiscomPackV2Schema.parse(readJson("data/discoms/v2/DL/NDMC.json"));
    expect(calcUniversalBill(ndmc, 350, { sanctionedKw: 3 }).blocked).toBe(true);
  });

  it("verifies audited constants_v2, subsidy.json, electrical.json, prices.json, and 110.json", () => {
    const c = readJson("ref/constants_v2.json");
    expect(c.scheme.janSamarthCutoffDate).toBe("2027-02-28");
    expect(c.scheme.dbtStatutoryDays).toBe(15);
    expect(c.scheme.dbtPracticalDays).toBe(45);
    expect(c.scheme.inverterDetailsUpdateBy).toBe("2027-01-15");
    expect(c.cfa.cfaBasis).toBe("MODULE_DC_CLAUSE_5K");
    expect(c.gst.hybridBatteryGstMode).toBe("SEPARATE_18_CONSERVATIVE");
    expect(c.loans.sbi.status).toBe("NEEDS_LIVE_CHECK");
    expect(c.topups.GJ.maxKwHardCliff).toBe(2.18);
    expect(c.topups.GJ.applyByDefault).toBe(false);
    expect(c.topups.BR.cap).toBe(20000);
    expect(c.topups.BR.applyByDefault).toBe(false);
    expect(c.topups.MH.name).toBe("SMART");

    const sub = readJson("data/subsidy.json");
    expect(sub.v2Timeline.janSamarthCutoffDate).toBe("2027-02-28");
    expect(sub.v2Timeline.appsAsOf20261228).toBe(9677338);

    const elec = readJson("data/catalog/electrical.json");
    for (const m of Object.values(elec.modules) as Array<{ dcrEligible: boolean; almmList2CellOrigin: string }>) {
      expect(m.dcrEligible).toBe(true);
      expect(m.almmList2CellOrigin).toContain("WAAREE");
    }
    for (const inv of [...elec.inverters, ...elec.hybridInverters]) {
      expect(inv.bisRNumber).toBeNull();
      expect(inv.bisStatus).toBe("BLOCKED_VERIFICATION");
    }

    const prices = readJson("data/catalog/prices.json");
    expect(prices.priceBasisPolicy.turnkeyOnGridInclGst).toBe("INCL_GST");
    const loomRack = prices.lfpBatteryPacks.find((x: { brandModel: string }) => x.brandModel.includes("(Rack)"));
    const loomWall = prices.lfpBatteryPacks.find((x: { brandModel: string }) => x.brandModel.includes("(Wall)"));
    expect(loomRack.priceInr).toBe(108000);
    expect(loomWall.priceInr).toBe(115000);
    expect(loomRack.gstInclusive).toBeNull();
    const exide = prices.leadAcidTubular.find((x: { brandModel: string }) => x.brandModel.includes("6LMS100"));
    expect(exide.gstInclusive).toBe(true);

    const p110 = readJson("data/pincodes/110.json");
    for (const code of ["110001", "110009", "110019", "110032"]) {
      const rec = p110.records.find((r: { pincode: string }) => r.pincode === code);
      expect(rec.deemedKw).toBe(10);
    }
  });

  it("supports coastal NE-monsoon exception in validateClimateRow", () => {
    const meta = { vintage: "2026-12-30", from: "2026-04-01", until: "2027-03-31", tier: 2 as const, citation: "NASA POWER", confidence: "HIGH" as const };
    expect(validateClimateRow({ meta, yieldPerKwp: 1550, aprMayDaily: 6.3, julAugDaily: 5.2, novDecDaily: 4.1, northeastMonsoonCoast: true }).ok).toBe(true);
    expect(validateClimateRow({ meta, yieldPerKwp: 1550, aprMayDaily: 6.3, julAugDaily: 5.2, novDecDaily: 6.5, northeastMonsoonCoast: true }).ok).toBe(false);
    expect(validateClimateRow({ meta, yieldPerKwp: 1550, aprMayDaily: 6.3, julAugDaily: 6.4 }).ok).toBe(false);
  });

  it("emits descriptive v2 state subsidy warnings for GJ cliff, BR GR, and MH SMART", () => {
    const base = { asOf: "2027-01-15", location: { pincode: "380001", state: "GJ", city: "Ahmedabad", discomId: "UGVCL" }, solar: { sizing: "KWP" as const, kwp: 3, panelW: 550 as const, topology: "ON_GRID" as const, dcr: true } };
    const gj3 = calcSubsidyV2({ input: InputSchemaV2.parse(base), kwp: 3, grossInr: 180000 });
    expect(gj3.warnings).toContain("STATE_TOPUP_GJ_CLIFF_EXCEEDED");
    expect(humanizeWarning("STATE_TOPUP_GJ_CLIFF_EXCEEDED")).toContain("2.18 kWp");

    const gj2 = calcSubsidyV2({ input: InputSchemaV2.parse({ ...base, solar: { ...base.solar, kwp: 2 } }), kwp: 2, grossInr: 120000 });
    expect(gj2.warnings).toContain("STATE_TOPUP_GJ_PENDING_GR");

    const br = calcSubsidyV2({ input: InputSchemaV2.parse({ ...base, location: { pincode: "800001", state: "BR", city: "Patna", discomId: "SBPDCL" } }), kwp: 2, grossInr: 120000 });
    expect(br.warnings).toContain("STATE_TOPUP_BR_PENDING_GR");

    const mhLow = calcSubsidyV2({ input: InputSchemaV2.parse({ ...base, location: { pincode: "411001", state: "MH", city: "Pune", discomId: "MSEDCL" } }), kwp: 1, grossInr: 65000, monthlyGrossKwh: 85 });
    expect(mhLow.warnings).toContain("STATE_TOPUP_MH_SMART_ELIGIBLE");
    expect(humanizeWarning("PMSG_SLOT_NOT_GUARANTEED")).toContain("2027-02-28");
  });
});
