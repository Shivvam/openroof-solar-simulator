import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  InputSchema,
  DiscomPackSchema,
  validateTod,
  calcMonthlyBill,
  calcCompositeGst,
  backCalcPreGst,
  calcEmi,
  calcSubsidy,
  runIndiaCashflow,
} from "../src/index.js";

const ROOT = path.resolve(__dirname, "../../..");
const fixt = DiscomPackSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/discom-fixt.json"), "utf8")));
const mpmk = DiscomPackSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/discom-mpmkvvcl.json"), "utf8")));

const mk = (overrides: Record<string, unknown> = {}) =>
  InputSchema.parse({
    asOf: "2027-01-15",
    location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
    ...overrides,
  });

describe("P3 money", () => {
  it("P3-CFA: domestic DCR ON_GRID kWp 1.5/2.5/3/6", () => {
    const inp = mk();
    expect(calcSubsidy(inp, 1.5, 100000).cfa).toBe(45000);
    expect(calcSubsidy(inp, 2.5, 160000).cfa).toBe(69000);
    expect(calcSubsidy(inp, 3, 180000).cfa).toBe(78000);
    expect(calcSubsidy(inp, 6, 350000).cfa).toBe(78000);
  });

  it("P3-SPL: HP 3 kWp -> 85800; HP 1.5 -> 49500", () => {
    const hp = mk({ location: { pincode: "171001", state: "HP", city: "Shimla", discomId: "HPSEBL" } });
    expect(calcSubsidy(hp, 3, 200000).cfa).toBe(85800);
    expect(calcSubsidy(hp, 1.5, 120000).cfa).toBe(49500);
  });

  it("P3-NODCR: -> 0, NON_DCR", () => {
    const r = calcSubsidy(mk({ solar: { dcr: false } }), 3, 180000);
    expect(r.cfa).toBe(0);
    expect(r.warnings).toContain("NON_DCR");
  });

  it("P3-OFF: OFF_GRID -> 0, OFF_GRID", () => {
    const r = calcSubsidy(mk({ solar: { topology: "OFF_GRID" } }), 3, 180000);
    expect(r.cfa).toBe(0);
    expect(r.warnings).toContain("OFF_GRID");
  });

  it("P3-RWA: 100 kWp; 20 homes -> 60 kWp, 1080000; 50 homes -> 100, 1800000", () => {
    const r20 = calcSubsidy(mk({ connection: { category: "RWA", households: 20, rwaIndividualKw: 0 } }), 100, 5000000);
    expect(r20.eligibleKw).toBe(60);
    expect(r20.cfa).toBe(1080000);
    const r50 = calcSubsidy(mk({ connection: { category: "RWA", households: 50, rwaIndividualKw: 0 } }), 100, 5000000);
    expect(r50.eligibleKw).toBe(100);
    expect(r50.cfa).toBe(1800000);
  });

  it("P3-DL: 3 kWp, quote 180000 -> cfa 78000, topup 78000, total 156000, gbi 0", () => {
    const dl = mk({ location: { pincode: "110003", state: "DL", city: "New Delhi", discomId: "BSES_RAJDHANI" } });
    const r = calcSubsidy(dl, 3, 180000);
    expect(r.cfa).toBe(78000);
    expect(r.topup).toBe(78000);
    expect(r.total).toBe(156000);
    expect(r.gbi).toBe(0);
  });

  it("P3-DLCLIFF: DL gross 420, self 260, import 160 -> bill subsidy false", () => {
    const dlPack = {
      ...fixt,
      id: "BSES_RAJDHANI",
      state: "DL",
      freeUnits: { kwh: 200, basis: "GROSS_INCL_SOLAR" as const, cliff: true },
    };
    const b = calcMonthlyBill({ pack: dlPack, importKwh: 160, selfConsumedKwh: 260 });
    expect(b.billSubsidyEligible).toBe(false);
  });

  it("P3-UP: 3 kWp -> total 108000", () => {
    const up = mk({ location: { pincode: "226001", state: "UP", city: "Lucknow", discomId: "MVVNL" } });
    expect(calcSubsidy(up, 3, 180000).total).toBe(108000);
  });

  it("P3-END: submit 2027-03-31 -> 78000; 2027-04-01 -> 0, PMSG_ENDED", () => {
    expect(calcSubsidy(mk({ installSubmitDate: "2027-03-31" }), 3, 180000).cfa).toBe(78000);
    const ended = calcSubsidy(mk({ installSubmitDate: "2027-04-01" }), 3, 180000);
    expect(ended.cfa).toBe(0);
    expect(ended.warnings).toContain("PMSG_ENDED");
  });

  it("P3-PAUSE: asOf 2026-12-29 -> PMSG_PORTAL_PAUSED", () => {
    const r = calcSubsidy(mk({ asOf: "2026-12-29" }), 3, 180000);
    expect(r.warnings).toContain("PMSG_PORTAL_PAUSED");
  });

  it("P3-GST: preGst 300000 -> 10500 + 16200 = 26700; 8.9%; 326700", () => {
    const g = calcCompositeGst(300000);
    expect(g.gst5).toBeCloseTo(10500, 2);
    expect(g.gst18).toBeCloseTo(16200, 2);
    expect(g.gst).toBeCloseTo(26700, 2);
    expect(g.effectivePct).toBeCloseTo(8.9, 2);
    expect(g.gross).toBeCloseTo(326700, 2);
  });

  it("P3-GSTINC: gross 326700 -> preGst 300000", () => {
    expect(backCalcPreGst(326700)).toBeCloseTo(300000, 2);
  });

  it("P3-MP: 462016, 3 kWp, 1-phase -> deemed true, meter 4000, cfa 78000", () => {
    const r = runIndiaCashflow({ input: mk(), pack: mpmk, kwp: 3, yearKwh: 4500, annualSavingY1: 30000, discomAvgRate: 7 });
    expect(r.deemedApproved).toBe(true);
    expect(r.invoice.meterFee).toBe(4000);
    expect(r.subsidy.cfa).toBe(78000);
  });

  it("P3-SLAB: FIXT 150/350/700 kWh -> 900/2600/6100", () => {
    expect(calcMonthlyBill({ pack: fixt, importKwh: 150 }).totalInr).toBeCloseTo(900, 2);
    expect(calcMonthlyBill({ pack: fixt, importKwh: 350 }).totalInr).toBeCloseTo(2600, 2);
    expect(calcMonthlyBill({ pack: fixt, importKwh: 700 }).totalInr).toBeCloseTo(6100, 2);
  });

  it("P3-NET: FIXT import 350, export 100 -> 1700", () => {
    expect(calcMonthlyBill({ pack: fixt, mode: "NET", importKwh: 350, exportKwh: 100 }).totalInr).toBeCloseTo(1700, 2);
  });

  it("P3-BANK: m1 import 100/export 250 -> 100; m2 import 300/export 0 -> 900", () => {
    const m1 = calcMonthlyBill({ pack: fixt, mode: "NET", importKwh: 100, exportKwh: 250, bankInKwh: 0 });
    expect(m1.totalInr).toBeCloseTo(100, 2);
    const m2 = calcMonthlyBill({ pack: fixt, mode: "NET", importKwh: 300, exportKwh: 0, bankInKwh: m1.bankOutKwh });
    expect(m2.totalInr).toBeCloseTo(900, 2);
  });

  it("P3-NB: import 350, export 100 -> 2250", () => {
    expect(calcMonthlyBill({ pack: fixt, mode: "NET_BILLING", importKwh: 350, exportKwh: 100 }).totalInr).toBeCloseTo(2250, 2);
  });

  it("P3-GROSS: use 350, generation 100 @3 -> 2300", () => {
    expect(calcMonthlyBill({ pack: fixt, mode: "GROSS", importKwh: 350, generationKwh: 100, exportRateOverride: 3 }).totalInr).toBeCloseTo(2300, 2);
  });

  it("P3-FEE: NET, export 2000 kWh, fee 0.75 -> 1500", () => {
    const b = calcMonthlyBill({ pack: fixt, mode: "NET", importKwh: 0, exportKwh: 2000, exportFeePerKwh: 0.75 });
    expect(b.exportFee).toBeCloseTo(1500, 2);
  });

  it("P3-EMI: 100000, 7%, 60 months -> 1980.12 +-0.01", () => {
    expect(Math.abs(calcEmi(100000, 7, 60) - 1980.12)).toBeLessThanOrEqual(0.01);
  });

  it("P3-OPEX: MP 3 kWp OPEX -> cfa 0, PPA and DISCOM rates both present", () => {
    const r = runIndiaCashflow({
      input: mk({ finance: { model: "OPEX", ppaRate: 4.5 } }),
      pack: mpmk, kwp: 3, yearKwh: 4500, annualSavingY1: 30000, discomAvgRate: 7.2,
    });
    expect(r.subsidy.cfa).toBe(0);
    expect(r.opex.ppaRate).toBe(4.5);
    expect(r.opex.discomRate).toBe(7.2);
  });

  it("P3-TOD: validator rejects solar mult >0.8 or residential peak <1.1", () => {
    expect(() => validateTod([{ block: "SOLAR", from: 10, to: 16, mult: 0.85 }], true)).toThrow(/TOD_INVALID/);
    expect(() => validateTod([{ block: "PEAK", from: 18, to: 22, mult: 1.05 }], true)).toThrow(/TOD_INVALID/);
    expect(() => validateTod([{ block: "SOLAR", from: 10, to: 16, mult: 0.8 }, { block: "PEAK", from: 18, to: 22, mult: 1.15 }], true)).not.toThrow();
  });
});
