import { describe, it, expect } from "vitest";
import {
  InputSchemaV2,
  V2_DISCOM_PACKS,
  calcCycleBillV2,
  calcEmissionsV2,
  calcInvoiceV2,
  calcSubsidyV2,
  calcWdvTaxShieldSchedule,
  getClimateCellById,
  planStringsV2,
  runIndiaDispatchV2,
  runIndiaLoadModelV2,
  runIndiaPvModelV2,
  runRichSimulationV2,
  sizeIndiaArrayV2,
} from "../src/index.js";

const bhopalCell = getClimateCellById("bhopal")!;
const delhiCell = getClimateCellById("delhi")!;
const lehCell = getClimateCellById("leh")!;
const tharCell = getClimateCellById("thar")!;
const trivandrumCell = getClimateCellById("trivandrum")!;
const srinagarCell = getClimateCellById("srinagar")!;

describe("simulator_logic_v2.md acceptance suite", () => {
  it("T-INV-01: 35,040-step energy balance < 1e-9 across topologies & strategies", () => {
    const pv = runIndiaPvModelV2({ kwp: 3.3, cell: bhopalCell });
    const inp = InputSchemaV2.parse({ location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" } });
    const ld = runIndiaLoadModelV2({ input: inp, cell: bhopalCell, pvStepKwh: pv.stepKwh });
    for (const topology of ["ON_GRID", "HYBRID", "OFF_GRID"] as const) {
      for (const strategy of ["SELF", "TOD", "BACKUP", "PEAK"] as const) {
        const d = runIndiaDispatchV2({
          pv: pv.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
          gridUp: ld.gridUp, topology, batteryKwh: topology === "ON_GRID" ? 0 : 5.12,
          strategy, invRatedAcKw: 5, invOffGridPeakKw: 10, maxBattChgKw: 5, maxBattDisKw: 5,
        });
        for (let i = 0; i < d.pvUsed.length; i++) {
          const diff = Math.abs((d.pvUsed[i] + d.imp[i] + d.discharge[i]) - (d.loadServed[i] + d.charge[i] + d.exp[i]));
          expect(diff).toBeLessThan(1e-9);
        }
      }
    }
  });

  it("T-PV-01: Bhopal & Delhi 1 kWp TOPCon yield & December POA boost", () => {
    const bh = runIndiaPvModelV2({ kwp: 1, cell: bhopalCell, tiltDeg: 23, azimuthDeg: 180, tech: "TOPCON" });
    const dl = runIndiaPvModelV2({ kwp: 1, cell: delhiCell, tiltDeg: 28, azimuthDeg: 180, tech: "TOPCON" });
    expect(bh.yieldPerKwp).toBeGreaterThanOrEqual(1500);
    expect(bh.yieldPerKwp).toBeLessThanOrEqual(1850);
    expect(dl.yieldPerKwp).toBeGreaterThanOrEqual(1450);
    expect(dl.yieldPerKwp).toBeLessThanOrEqual(1850);
    const bhDecBoost = (bh.monthPoaKwh[11] - bh.monthGhiKwh[11]) / bh.monthGhiKwh[11];
    expect(bhDecBoost).toBeGreaterThan(0.2);
  });

  it("T-SZ-01: FROM_BILL self-consistency across Trivandrum, Bhopal, Srinagar", () => {
    for (const cell of [trivandrumCell, bhopalCell, srinagarCell]) {
      const sz = sizeIndiaArrayV2({
        mode: "FROM_BILL", monthlyKwh: 400, offsetPct: 100, panelW: 550,
        sanctionedKw: 10, maxSolarToSanctionedRatio: 1, pvProbeInput: { cell },
      });
      const impliedMo = (sz.targetKwp * sz.unitAnnualKwhPerKwp) / 12;
      expect(Math.abs(impliedMo - 400) / 400).toBeLessThan(0.001);
    }
  });

  it("T-ST-01: 10x550W PERC HYBRID in Leh (-20C) & Thar (78C cell) auto-partitions to 2x5s", () => {
    for (const cell of [lehCell, tharCell]) {
      const sp = planStringsV2({
        panels: 10, panelW: 550, kwp: 5.5, topology: "HYBRID", phase: 1,
        cell, tech: "PERC", overrideKva: 5,
      });
      expect(sp.strings).toBe(2);
      expect(sp.perString).toBe(5);
      expect(sp.coldVoc).toBeLessThanOrEqual(sp.inverter.maxVdc * 0.98);
      expect(sp.hotVmp).toBeGreaterThanOrEqual(sp.inverter.mpptMinVdc);
      expect(sp.mpptCurrentA).toBeLessThanOrEqual(sp.inverter.mpptMaxCurrentA);
    }
  });

  it("T-GS-01: 3 kW On-Grid gross excl meter = 179685; Hybrid LFP SPLIT_INVOICE 18% GST; card delta 0", () => {
    const pack = V2_DISCOM_PACKS.MPMKVVCL;
    const onInp = InputSchemaV2.parse({
      location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL", tier: "TIER_2" },
      connection: { includeMeterFee: false },
      solar: { sizing: "KWP", kwp: 3, topology: "ON_GRID" },
      battery: { kwh: 0, invoiceMode: "SPLIT_INVOICE" },
    });
    const onInv = calcInvoiceV2({ input: onInp, pack, kwp: 3, batteryKwh: 0 });
    expect(Math.round(onInv.gross)).toBe(179685);

    const hyInp = InputSchemaV2.parse({
      location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL", tier: "TIER_2" },
      connection: { includeMeterFee: false },
      solar: { sizing: "KWP", kwp: 3, topology: "HYBRID" },
      battery: { kwh: 5.12, invoiceMode: "SPLIT_INVOICE" },
    });
    const hyInv = calcInvoiceV2({ input: hyInp, pack, kwp: 3, batteryKwh: 5.12 });
    expect(Math.round(hyInv.gstBess)).toBe(Math.round(76500 * 0.18));

    const sim = runRichSimulationV2({ input: hyInp, pack });
    const row = sim.sweep.find((r) => r.kwh === 5.12)!;
    expect(Math.round(row.netCapex)).toBe(Math.round(sim.cashflow.netCapex));
  });

  it("T-LC-01: 3.3 kWp Bhopal preserves NPV(On-Grid) > NPV(Hybrid LFP) > NPV(Hybrid Lead-Acid)", () => {
    const pack = V2_DISCOM_PACKS.MPMKVVCL;
    const run = (topology: "ON_GRID" | "HYBRID", chemistry: "LFP" | "LEAD", kwh: number) =>
      runRichSimulationV2({
        input: InputSchemaV2.parse({
          location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL", lat: 23.22, lon: 77.42 },
          solar: { sizing: "KWP", kwp: 3.3, topology },
          battery: { chemistry, kwh },
          finance: { includeReplacements: true, omMode: "AMC", discountPct: 7.5 },
        }),
        pack,
      }).cashflow.npv;
    const npvOn = run("ON_GRID", "LFP", 0);
    const npvLfp = run("HYBRID", "LFP", 5.12);
    const npvLead = run("HYBRID", "LEAD", 5.0);
    expect(npvOn).toBeGreaterThan(npvLfp);
    expect(npvLfp).toBeGreaterThan(npvLead);
  });

  it("T-CI-01: Rs 50L C&I 25-yr 40% WDV tax shield PV matches >=180d & <180d", () => {
    const full = calcWdvTaxShieldSchedule({ openingBlock: 5_000_000, years: 25, taxRatePct: 25.168, halfYearFirstYear: false, discountPct: 10 });
    const half = calcWdvTaxShieldSchedule({ openingBlock: 5_000_000, years: 25, taxRatePct: 25.168, halfYearFirstYear: true, discountPct: 10 });
    expect(Math.abs(full.pvTotal - 1_006_720)).toBeLessThanOrEqual(500);
    expect(Math.abs(half.pvTotal - 960_960)).toBeLessThanOrEqual(500);
  });

  it("T-TB-01: MPMKVVCL 155 kWh deemed load & TANGEDCO 500 vs 501 bi-monthly cliff", () => {
    const mp = calcCycleBillV2({ pack: V2_DISCOM_PACKS.MPMKVVCL, areaType: "URBAN", importKwh: 155 });
    expect(mp.fixed).toBe(330); // ceil(155/15)=11 -> 1.1 kW * Rs 30/0.1kW
    expect(mp.duty).toBeCloseTo(mp.energy * 0.12, 2);

    const tn500 = calcCycleBillV2({ pack: V2_DISCOM_PACKS.TNPDCL, importKwh: 500 });
    const tn501 = calcCycleBillV2({ pack: V2_DISCOM_PACKS.TNPDCL, importKwh: 501 });
    expect(tn500.energy).toBeCloseTo(1570, 2);
    expect(tn501.energy).toBeCloseTo(2048.4, 1);
  });

  it("T-SUB-01: RWA deducts rwaIndividualKw; Delhi 450 gross u/mo gets Rs 0 bill subsidy", () => {
    const rwa = calcSubsidyV2({
      input: InputSchemaV2.parse({
        location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
        connection: { category: "RWA", households: 100, rwaIndividualKw: 50 },
        solar: { sizing: "KWP", kwp: 300, topology: "ON_GRID", dcr: true, almm: true },
      }),
      kwp: 300, grossInr: 15_000_000,
    });
    expect(rwa.eligibleKw).toBe(250);

    const dl = calcCycleBillV2({ pack: V2_DISCOM_PACKS.BSES_RAJDHANI, importKwh: 150, selfConsumedKwh: 300 });
    expect(dl.billSubsidyEligible).toBe(false);
    expect(dl.subsidyReduction).toBe(0);
  });

  it("T-CO-01: 3.3 kWp Bhopal CEA v22.0 emissions (0.675 WA) & mature trees (0.55 tCO2)", () => {
    const em = calcEmissionsV2(5280, 0.6, 25);
    expect(em.co2Life25TonnesWa).toBeCloseTo(82.97, 1);
    expect(em.equivalentMatureTrees).toBe(151);
  });
});
