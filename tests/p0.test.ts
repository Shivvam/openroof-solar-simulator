import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { checkIdsAgainstResults } from "../scripts/gate.js";
import { simulate } from "../vendor/energysimulator-engine/sim/engine.js";

const ROOT = path.resolve(__dirname, "..");

const sha = (p: string) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

describe("P0 fork and harness", () => {
  it("P0-UP: vendored copy reproduces upstream output for one fixed input", () => {
    const golden = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/p0-golden.json"), "utf8"));
    const r = simulate({
      consumption_kwh: 3500,
      pv_kwp: 4,
      yield_kwh_per_kwp: 1000,
      battery_kwh: 5,
      import_price: 0.3,
      export_price: 0.08,
      solar_weather: true,
    });
    expect(r.pv.produced).toBeCloseTo(golden.produced, 6);
    expect(r.base.cost).toBeCloseTo(golden.baseCost, 6);
    expect(r.pv.cost).toBeCloseTo(golden.pvCost, 6);
    expect(r.battery.cost).toBeCloseTo(golden.batCost, 6);
    expect(r.battery.cycles).toBe(golden.batCycles);
    expect(r.battery.shifted).toBeCloseTo(golden.batShifted, 6);
  });

  it("P0-LIC: LICENSE and NOTICE byte-identical to upstream", () => {
    const up = path.join(ROOT, "vendor/energysimulator-engine");
    expect(sha(path.join(ROOT, "LICENSE"))).toBe(sha(path.join(up, "LICENSE")));
    expect(sha(path.join(ROOT, "NOTICE"))).toBe(sha(path.join(up, "NOTICE")));
  });

  it("P0-GATE: gate fails on a deliberately unimplemented ID", () => {
    const missing = checkIdsAgainstResults(["P0-UP", "P0-FAKE"], {
      testResults: [{ assertionResults: [{ title: "P0-UP: ok", status: "passed" }] }],
    });
    expect(missing).toEqual(["P0-FAKE"]);
  });
});
