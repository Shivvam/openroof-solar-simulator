import { CONSTANTS_V2, type TariffPackV2, type TariffScheduleV2 } from "./contractsV2.js";

const delhiCliff: TariffScheduleV2["subsidyCliff"] = {
  basis: "GROSS_INCL_SOLAR",
  rules: [
    { maxKwh: CONSTANTS_V2.delhiBill.fullMaxKwh, type: "FREE_PCT", value: 100 },
    { maxKwh: CONSTANTS_V2.delhiBill.partialMaxKwh, type: "FREE_PCT", value: 50, capInr: CONSTANTS_V2.delhiBill.partialCapInr },
  ],
};

const mpDeemed = (isUrban: boolean): TariffScheduleV2["fixedChargeModel"] => ({
  type: "DEEMED_LOAD_MP",
  flatBands: [{ maxKwh: 50, inr: isUrban ? 81 : 67 }, { maxKwh: 150, inr: isUrban ? 134 : 111 }],
  aboveKwh: 150,
  unitsPer01Kw: 15,
  slabRatesPer01Kw: [{ maxKwh: 100000, inr: isUrban ? 30 : 28 }],
});

const mpSlabs: TariffScheduleV2["slabStructure"] = {
  mode: "TELESCOPIC",
  slabs: [
    { maxKwh: 50, rate: 4.71 }, { maxKwh: 150, rate: 5.67 },
    { maxKwh: 300, rate: 7.05 }, { maxKwh: null, rate: 7.24 },
  ],
};
const mpDuty: TariffScheduleV2["electricityDuty"] = {
  mode: "TIERED_UNIT_PCT",
  tiers: [{ maxKwh: 100, pct: 9 }, { maxKwh: null, pct: 12 }],
  base: "ENERGY_FPPA",
};

export const V2_DISCOM_PACKS: Record<string, TariffPackV2> = {
  MPMKVVCL: {
    discomId: "MPMKVVCL", state: "MP", orderRef: "MPERC FY 2026-27 LV-1.2 Domestic",
    effectiveFrom: "2026-04-01", validUntil: "2027-03-31", billingCycleMonths: 1,
    fixedChargeModel: mpDeemed(true), slabStructure: mpSlabs,
    fppas: { mode: "INR_PER_KWH", value: 0 }, wheelingInrPerKwh: 0, electricityDuty: mpDuty,
    areaVariants: {
      URBAN: { fixedChargeModel: mpDeemed(true), slabStructure: mpSlabs, fppas: { mode: "INR_PER_KWH", value: 0 }, wheelingInrPerKwh: 0, electricityDuty: mpDuty },
      RURAL: { fixedChargeModel: mpDeemed(false), slabStructure: mpSlabs, fppas: { mode: "INR_PER_KWH", value: 0 }, wheelingInrPerKwh: 0, electricityDuty: mpDuty },
    },
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 0 },
    meterFees: { appFee: 0, labTestFee: 4150, p1Hardware: 0, p3Hardware: 3570, hardwareGstPct: 18 },
    maxSolarToSanctionedRatio: 1.0, ceigThresholdKw: 50, dtCapacityLimitPct: 80,
  },
  TNPDCL: {
    discomId: "TNPDCL", state: "TN", orderRef: "TNERC Order No. 7/2026 Bi-Monthly LT-1A",
    effectiveFrom: "2026-05-10", validUntil: "2027-03-31", billingCycleMonths: 2,
    fixedChargeModel: { type: "FLAT_PHASE", p1: 0, p3: 0 },
    slabStructure: {
      mode: "CONSUMPTION_GROUP",
      groups: [
        { maxCycleKwh: 500, slabs: [{ maxKwh: 200, rate: 0 }, { maxKwh: 400, rate: 4.7 }, { maxKwh: 500, rate: 6.3 }] },
        { maxCycleKwh: null, slabs: [{ maxKwh: 100, rate: 0 }, { maxKwh: 400, rate: 4.7 }, { maxKwh: 500, rate: 6.3 }, { maxKwh: 600, rate: 8.4 }, { maxKwh: 800, rate: 9.45 }, { maxKwh: 1000, rate: 10.5 }, { maxKwh: null, rate: 11.55 }] },
      ],
    },
    fppas: { mode: "INR_PER_KWH", value: 0 }, wheelingInrPerKwh: 0,
    electricityDuty: { mode: "FLAT_PCT", pct: 0, base: "ENERGY" },
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 0 },
    meterFees: { appFee: 1000, labTestFee: 0, p1Hardware: 0, p3Hardware: 0, hardwareGstPct: 18 },
    maxSolarToSanctionedRatio: 1.0, ceigThresholdKw: 50, dtCapacityLimitPct: 75,
  },
  BSES_RAJDHANI: {
    discomId: "BSES_RAJDHANI", state: "DL", orderRef: "DERC Schedule 2021-09-30 + PPAC 2026-12-10 (7.94%)",
    effectiveFrom: "2021-10-01", validUntil: "2027-03-31", billingCycleMonths: 1,
    fixedChargeModel: { type: "PER_KW_SANCTIONED", ratePerKw: 20, minInr: 20 },
    slabStructure: { mode: "TELESCOPIC", slabs: [{ maxKwh: 200, rate: 3.0 }, { maxKwh: 400, rate: 4.5 }, { maxKwh: 800, rate: 6.5 }, { maxKwh: 1200, rate: 7.0 }, { maxKwh: null, rate: 8.0 }] },
    fppas: { mode: "PCT_ENERGY", value: 7.94 }, wheelingInrPerKwh: 0,
    electricityDuty: { mode: "FLAT_PCT", pct: 5, base: "ENERGY_FPPA" },
    subsidyCliff: delhiCliff,
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 0 },
    meterFees: { appFee: 0, labTestFee: 0, p1Hardware: 1000, p3Hardware: 1000, hardwareGstPct: 0 },
    maxSolarToSanctionedRatio: 0.9, ceigThresholdKw: 10, dtCapacityLimitPct: 100,
  },
  BSES_YAMUNA: {
    discomId: "BSES_YAMUNA", state: "DL", orderRef: "DERC Schedule 2021-09-30 + PPAC 2026-12-10 (7.43%)",
    effectiveFrom: "2021-10-01", validUntil: "2027-03-31", billingCycleMonths: 1,
    fixedChargeModel: { type: "PER_KW_SANCTIONED", ratePerKw: 20, minInr: 20 },
    slabStructure: { mode: "TELESCOPIC", slabs: [{ maxKwh: 200, rate: 3.0 }, { maxKwh: 400, rate: 4.5 }, { maxKwh: 800, rate: 6.5 }, { maxKwh: 1200, rate: 7.0 }, { maxKwh: null, rate: 8.0 }] },
    fppas: { mode: "PCT_ENERGY", value: 7.43 }, wheelingInrPerKwh: 0,
    electricityDuty: { mode: "FLAT_PCT", pct: 5, base: "ENERGY_FPPA" },
    subsidyCliff: delhiCliff,
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 0 },
    meterFees: { appFee: 0, labTestFee: 0, p1Hardware: 1000, p3Hardware: 1000, hardwareGstPct: 0 },
    maxSolarToSanctionedRatio: 0.9, ceigThresholdKw: 10, dtCapacityLimitPct: 100,
  },
  TPDDL: {
    discomId: "TPDDL", state: "DL", orderRef: "DERC Schedule 2021-09-30 + PPAC 2026-12-10 (8.50%)",
    effectiveFrom: "2021-10-01", validUntil: "2027-03-31", billingCycleMonths: 1,
    fixedChargeModel: { type: "PER_KW_SANCTIONED", ratePerKw: 20, minInr: 20 },
    slabStructure: { mode: "TELESCOPIC", slabs: [{ maxKwh: 200, rate: 3.0 }, { maxKwh: 400, rate: 4.5 }, { maxKwh: 800, rate: 6.5 }, { maxKwh: 1200, rate: 7.0 }, { maxKwh: null, rate: 8.0 }] },
    fppas: { mode: "PCT_ENERGY", value: 8.5 }, wheelingInrPerKwh: 0,
    electricityDuty: { mode: "FLAT_PCT", pct: 5, base: "ENERGY_FPPA" },
    subsidyCliff: delhiCliff,
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 0 },
    meterFees: { appFee: 0, labTestFee: 0, p1Hardware: 1000, p3Hardware: 1000, hardwareGstPct: 0 },
    maxSolarToSanctionedRatio: 0.9, ceigThresholdKw: 10, dtCapacityLimitPct: 100,
  },
  MSEDCL: {
    discomId: "MSEDCL", state: "MH", orderRef: "MERC Case No. 75/2025 dated 2026-03-25",
    effectiveFrom: "2026-04-01", validUntil: "2027-03-31", billingCycleMonths: 1,
    fixedChargeModel: { type: "FLAT_PHASE", p1: 130, p3: 565 },
    slabStructure: { mode: "TELESCOPIC", slabs: [{ maxKwh: 100, rate: 3.96 }, { maxKwh: 300, rate: 10.8 }, { maxKwh: 500, rate: 15.03 }, { maxKwh: null, rate: 17.53 }] },
    fppas: { mode: "INR_PER_KWH", value: 0 }, wheelingInrPerKwh: 1.6,
    electricityDuty: { mode: "FLAT_PCT", pct: 16, base: "ENERGY_FPPA" },
    metering: { mode: "NET", settlement: "ANNUAL", exportRate: 2.82 },
    meterFees: { appFee: 500, labTestFee: 0, p1Hardware: 0, p3Hardware: 0, hardwareGstPct: 18 },
    maxSolarToSanctionedRatio: 1.0, ceigThresholdKw: 50, dtCapacityLimitPct: 70,
  },
};
