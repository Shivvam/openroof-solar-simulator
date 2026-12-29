import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  sizeIndiaArray,
  runIndiaPvModel,
  runIndiaLoadModel,
  runIndiaDispatch,
  invertBillToKwh,
  InputSchema,
  DiscomPackSchema,
  PincodeSchema,
} from "../src/index.js";

const ROOT = path.resolve(__dirname, "../../..");
const fixt = DiscomPackSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/discom-fixt.json"), "utf8")));
const bhopal = PincodeSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/pincode-462016.json"), "utf8")));

describe("P2 physics", () => {
  it("P2-540: 3.0 kWp, 540 W -> 6 panels, 3.24 kWp", () => {
    const r = sizeIndiaArray({ mode: "KWP", kwp: 3.0, panelW: 540 });
    expect(r.panels).toBe(6);
    expect(r.kwp).toBeCloseTo(3.24, 4);
  });

  it("P2-610: 3.0 kWp, 610 W -> 5 panels, 3.05 kWp", () => {
    const r = sizeIndiaArray({ mode: "KWP", kwp: 3.0, panelW: 610 });
    expect(r.panels).toBe(5);
    expect(r.kwp).toBeCloseTo(3.05, 4);
  });

  it("P2-BILLSIZE: 300 kWh, 100%, PSH 5, 550 W -> 5 panels, 2.75 kWp", () => {
    const r = sizeIndiaArray({ mode: "FROM_BILL", monthlyKwh: 300, offsetPct: 100, psh: 5, panelW: 550 });
    expect(r.panels).toBe(5);
    expect(r.kwp).toBeCloseTo(2.75, 4);
  });

  it("P2-ROOF: 19 panels x 2.573 m2 x 1.35 -> 66.0 +-0.1 m2", () => {
    const r = sizeIndiaArray({ mode: "PANELS", panels: 19, panelW: 550, glassSqm: 2.573, roofMult: 1.35 });
    expect(Math.abs(r.roofSqm - 66.0)).toBeLessThanOrEqual(0.1);
  });

  it("P2-INV: FIXT bill Rs 2600 -> 350 kWh +-1", () => {
    const kwh = invertBillToKwh(2600, fixt, 1);
    expect(Math.abs(kwh - 350)).toBeLessThanOrEqual(1);
  });

  it("P2-ISL: ON_GRID, grid 0, 850 W/m2, load 0.6 kW -> pv 0, unserved 0.6, curtailed true", () => {
    const r = runIndiaDispatch({
      pv: [0.85 * 0.25], load: [0.6 * 0.25], gridUp: [0], topology: "ON_GRID", batteryKwh: 0,
    });
    expect(r.pvUsed[0]).toBe(0);
    expect(r.unserved[0]).toBeCloseTo(0.6 * 0.25, 6);
    expect(r.totals.curtailedAny).toBe(true);
  });

  it("P2-HYB: HYBRID, grid 0, PV 2, load 0.6, SoC 50% -> unserved 0, charge >0", () => {
    const r = runIndiaDispatch({
      pv: [2 * 0.25], load: [0.6 * 0.25], gridUp: [0], topology: "HYBRID", batteryKwh: 5.12, initialSocPct: 50,
    });
    expect(r.unserved[0]).toBe(0);
    expect(r.charge[0]).toBeGreaterThan(0);
  });

  it("P2-EV: 1 car, 2800 kWh/yr, 7.4 kW, NIGHT -> peak >=7 kW, active steps <10%", () => {
    const inp = InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
      consumption: {
        mode: "PRESET",
        preset: "AVG_300",
        appliances: { ev4w: 1, evKwhYr: 2800, evKw: 7.4, evWindow: "NIGHT" },
      },
    });
    const load = runIndiaLoadModel(inp, fixt);
    expect(load.evPeakKw).toBeGreaterThanOrEqual(7);
    expect(load.evActiveStepFraction).toBeLessThan(0.1);
  });

  it("P2-BAL: every step energy balance holds and curtailed excluded from pv", () => {
    const inp = InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
      consumption: { outage: { hoursPerDay: 2, bias: "DAY", seed: 42 } },
      solar: { topology: "HYBRID", kwp: 5 },
    });
    const pv = runIndiaPvModel({ kwp: 5, monthGhi: bhopal.monthGhi, monthTempC: bhopal.monthTempC });
    const load = runIndiaLoadModel(inp, fixt, pv.stepKwh);
    const d = runIndiaDispatch({
      pv: pv.stepKwh, load: load.totalStepKwh, criticalLoad: load.criticalStepKwh,
      gridUp: load.gridUp, topology: "HYBRID", batteryKwh: 5.12,
    });
    for (let i = 0; i < d.pvUsed.length; i++) {
      const lhs = d.pvUsed[i] + d.imp[i] + d.discharge[i];
      const rhs = d.loadServed[i] + d.charge[i] + d.exp[i];
      expect(Math.abs(lhs - rhs)).toBeLessThan(1e-6);
    }
    expect(d.totals.curtailed).toBeGreaterThan(0);
  });

  it("P2-RTE: LFP, 1 kWh in -> 0.90 +-0.01 kWh out", () => {
    const r = runIndiaDispatch({
      pv: [1.0, 0], load: [0, 2.0], gridUp: [1, 1],
      topology: "HYBRID", batteryKwh: 10, chemistry: "LFP", initialSocPct: 20, reservePct: 20,
    });
    expect(r.totals.charge).toBeCloseTo(1.0, 6);
    expect(Math.abs(r.totals.discharge - 0.9)).toBeLessThanOrEqual(0.01);
  });

  it("P2-MON: MP fixture Jul+Aug mean daily yield < Apr+May", () => {
    const pv = runIndiaPvModel({ kwp: 3, monthGhi: bhopal.monthGhi, monthTempC: bhopal.monthTempC });
    const julAug = (pv.monthKwh[6] + pv.monthKwh[7]) / 62;
    const aprMay = (pv.monthKwh[3] + pv.monthKwh[4]) / 61;
    expect(julAug).toBeLessThan(aprMay);
  });

  it("P2-WF: ideal x product(1 - loss) = delivered energy +-0.1%", () => {
    const pv = runIndiaPvModel({ kwp: 4, monthGhi: bhopal.monthGhi, monthTempC: bhopal.monthTempC });
    const l = pv.lossPct;
    const expected = pv.idealYearKwh * (1 - l.temperature / 100) * (1 - l.soiling / 100) * (1 - l.shading / 100) * (1 - l.wiring / 100) * (1 - l.inverter / 100);
    expect(Math.abs(pv.yearKwh - expected) / expected).toBeLessThan(0.001);
  });

  it("P2-PERF: one year <500 ms in Node; same seed -> identical output", () => {
    const inp = InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
      consumption: { outage: { hoursPerDay: 2, seed: 7 } },
    });
    const t0 = performance.now();
    const pv1 = runIndiaPvModel({ kwp: 3, monthGhi: bhopal.monthGhi, monthTempC: bhopal.monthTempC });
    const ld1 = runIndiaLoadModel(inp, fixt, pv1.stepKwh);
    const d1 = runIndiaDispatch({ pv: pv1.stepKwh, load: ld1.totalStepKwh, criticalLoad: ld1.criticalStepKwh, gridUp: ld1.gridUp, topology: "HYBRID", batteryKwh: 5.12 });
    const elapsed = performance.now() - t0;
    const ld2 = runIndiaLoadModel(inp, fixt, pv1.stepKwh);
    const d2 = runIndiaDispatch({ pv: pv1.stepKwh, load: ld2.totalStepKwh, criticalLoad: ld2.criticalStepKwh, gridUp: ld2.gridUp, topology: "HYBRID", batteryKwh: 5.12 });
    expect(elapsed).toBeLessThan(500);
    expect(d1.totals).toEqual(d2.totals);
  });
});
