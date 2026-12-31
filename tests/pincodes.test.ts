import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { clearPincodeCache, resolvePincodeServer } from "../src/lib/pincodeStore.js";
import { listSimulatableDiscoms } from "../src/lib/fixtures.js";
import { handleGetPincode, handlePostSimulate } from "../src/lib/handlers.js";
import { canAdvanceFromStep1 } from "../src/lib/simulatorFlow.js";
import { resetRateLimits } from "../src/lib/rateLimit.js";

const ROOT = path.resolve(__dirname, "..");

describe("R1 pincode shards integration", () => {
  beforeEach(() => {
    clearPincodeCache();
    resetRateLimits();
  });

  it("resolves all 6 R1 anchor pincodes from data/pincodes/{prefix3}.json", () => {
    const cases: Array<[string, string, string]> = [
      ["110001", "DL", "NDMC"],
      ["110009", "DL", "TPDDL"],
      ["110019", "DL", "BSES_RAJDHANI"],
      ["110032", "DL", "BSES_YAMUNA"],
      ["462016", "MP", "MPMKVVCL"],
      ["500001", "TG", "TGSPDCL"],
    ];
    for (const [code, state, discom] of cases) {
      const pin = resolvePincodeServer(code, ROOT);
      expect(pin, code).not.toBeNull();
      expect(pin!.state).toBe(state);
      expect(pin!.defaultDiscom).toBe(discom);
      expect(pin!.discomIds).toContain(discom);
    }
    const bhopal = resolvePincodeServer("462016", ROOT)!;
    expect(bhopal.sunHours).toBe(5.16);
    expect(bhopal.meterFee.p1).toBe(4150);
  });

  it("excludes synthetic 110099 from production 110.json while keeping fixture fallback", () => {
    const shard = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pincodes/110.json"), "utf8"));
    const pins = shard.records.map((r: { pincode: string }) => r.pincode);
    expect(pins).not.toContain("110099");

    const fallback = resolvePincodeServer("110099", ROOT);
    expect(fallback).not.toBeNull();
    expect(fallback!.needsChoice).toBe(true);
  });

  it("serves sharded pincodes via handleGetPincode and guards invalid/unmapped codes", async () => {
    expect(handleGetPincode("110019").status).toBe(200);
    expect(handleGetPincode("500001").status).toBe(200);
    expect(handleGetPincode("000000").status).toBe(400);
    expect(handleGetPincode("400001").status).toBe(404);
  });

  it("blocks simulation when DISCOM surcharge is null (NDMC 110001) and simulates TGSPDCL 500001", async () => {
    const ndmc = resolvePincodeServer("110001", ROOT)!;
    expect(canAdvanceFromStep1("110001", "NDMC", ndmc)).toEqual({
      ok: false,
      needsChoice: false,
      reason: "DISCOM_TARIFF_UNAVAILABLE",
    });

    const ndmcRes = await handlePostSimulate(new Request("http://localhost/api/simulate", {
      method: "POST",
      body: JSON.stringify({
        asOf: "2027-01-15",
        location: { pincode: "110001", state: "DL", city: "New Delhi", discomId: "NDMC" },
        solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID" },
      }),
    }));
    expect(ndmcRes.status).toBe(422);
    const body = await ndmcRes.json() as { error: string };
    expect(body.error).toBe("DISCOM_TARIFF_UNAVAILABLE");

    const hyd = resolvePincodeServer("500001", ROOT)!;
    expect(canAdvanceFromStep1("500001", "TGSPDCL", hyd)).toEqual({
      ok: true,
      needsChoice: false,
    });
    const simRes = await handlePostSimulate(new Request("http://localhost/api/simulate", {
      method: "POST",
      body: JSON.stringify({
        asOf: "2027-01-15",
        location: { pincode: "500001", state: "TG", city: "Hyderabad", discomId: "TGSPDCL" },
        solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID" },
      }),
    }));
    expect(simRes.status).toBe(200);
  });

  it("simulates Delhi 110019 (BSES_RAJDHANI) end-to-end", async () => {
    const brpl = resolvePincodeServer("110019", ROOT)!;
    expect(canAdvanceFromStep1("110019", undefined, brpl).ok).toBe(true);

    const simRes = await handlePostSimulate(new Request("http://localhost/api/simulate", {
      method: "POST",
      body: JSON.stringify({
        asOf: "2027-01-15",
        location: { pincode: "110019", state: "DL", city: "New Delhi", discomId: "BSES_RAJDHANI" },
        solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID" },
      }),
    }));
    expect(simRes.status).toBe(200);
  });

  it("maps wider DL, Central MP, and non-Mumbai MH shards while excluding out-of-scope DISCOMs", async () => {
    const gwalior = resolvePincodeServer("474001", ROOT)!;
    expect(gwalior.state).toBe("MP");
    expect(gwalior.defaultDiscom).toBe("MPMKVVCL");

    const pune = resolvePincodeServer("411001", ROOT)!;
    expect(pune.state).toBe("MH");
    expect(pune.defaultDiscom).toBe("MSEDCL");

    const delhiOther = resolvePincodeServer("110025", ROOT)!;
    expect(delhiOther.needsChoice).toBe(true);
    expect(delhiOther.discomIds).toContain("BSES_RAJDHANI");
    expect(canAdvanceFromStep1("110025", undefined, delhiOther).ok).toBe(false);
    expect(canAdvanceFromStep1("110025", "BSES_RAJDHANI", delhiOther).ok).toBe(true);

    // Must not misassign Indore (MPPKVVCL), Jabalpur (MPPooKVVCL), or Mumbai (400* overlap)
    expect(resolvePincodeServer("452001", ROOT)).toBeNull();
    expect(resolvePincodeServer("482001", ROOT)).toBeNull();
    expect(resolvePincodeServer("400001", ROOT)).toBeNull();

    const manualIds = listSimulatableDiscoms().map((d) => d.id);
    expect(manualIds).toHaveLength(20);
    expect(manualIds).toEqual(expect.arrayContaining([
      "BSES_RAJDHANI", "BSES_YAMUNA", "TPDDL",
      "DGVCL", "MGVCL", "PGVCL", "UGVCL",
      "BESCOM", "CESC_MYS", "GESCOM", "HESCOM", "MESCOM",
      "KSEB", "MSEDCL",
      "MPMKVVCL", "MPPKVVCL", "MPPooKVVCL",
      "TGNPDCL", "TGSPDCL", "TNPDCL",
    ]));
    expect(manualIds).not.toContain("NDMC");
    expect(manualIds).not.toContain("FIXT");

    const puneSim = await handlePostSimulate(new Request("http://localhost/api/simulate", {
      method: "POST",
      body: JSON.stringify({
        asOf: "2027-01-15",
        location: { pincode: "411001", state: "MH", city: "Pune", discomId: "MSEDCL" },
        solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID" },
      }),
    }));
    expect(puneSim.status).toBe(200);
  });
});
