import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  InputSchema,
  DiscomPackSchema,
  PincodeSchema,
  encodeInputToUrl,
  decodeInputFromUrl,
  assertCompleteTariff,
  TOTAL_STEPS,
} from "../src/index.js";

const ROOT = path.resolve(__dirname, "../../..");
const readFixture = (name: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures", name), "utf8"));

const baseLoc = { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" };

describe("P1 contracts and fixtures", () => {
  it("P1-RT: decode(encode(x)) equals x for URL-safe fields; meter data and PII excluded", () => {
    const input = {
      asOf: "2027-01-15",
      location: baseLoc,
      consumption: { mode: "METER_FILE" as const, interval: new Array(TOTAL_STEPS).fill(0.1) },
      solar: { kwp: 5, panelW: 550 as const, topology: "HYBRID" as const },
      epc: { company: "Secret Solar", rep: "Ravi", whatsapp: "9999999999", customer: "Anita", pricePerW: 55 },
      telemetry: { settings: true, profile: true },
    };
    const token = encodeInputToUrl(input);
    const decoded = decodeInputFromUrl(token);
    expect(decoded.location).toEqual(baseLoc);
    expect(decoded.solar.kwp).toBe(5);
    expect(decoded.consumption.interval).toBeUndefined();
    expect(decoded.epc?.company).toBeUndefined();
    expect(decoded.epc?.customer).toBeUndefined();
    expect(decoded.epc?.pricePerW).toBe(55);
    expect(decoded.telemetry).toBeUndefined();
    expect(atob(token.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("Secret Solar");
  });

  it("P1-BAD: invalid pincode, 401 W panel, METER_FILE with length!=35040 are rejected", () => {
    expect(InputSchema.safeParse({ asOf: "2027-01-15", location: { ...baseLoc, pincode: "062016" } }).success).toBe(false);
    expect(InputSchema.safeParse({ asOf: "2027-01-15", location: baseLoc, solar: { panelW: 401 } }).success).toBe(false);
    expect(
      InputSchema.safeParse({ asOf: "2027-01-15", location: baseLoc, consumption: { mode: "METER_FILE", interval: [1, 2, 3] } }).success
    ).toBe(false);
  });

  it("P1-DEF: minimal input gets defaults", () => {
    const parsed = InputSchema.parse({ asOf: "2027-01-15", location: baseLoc });
    expect(parsed.persona).toBe("HOMEOWNER");
    expect(parsed.applicationDate).toBe("2027-01-15");
    expect(parsed.installSubmitDate).toBe("2027-01-15");
    expect(parsed.connection.metering).toBe("AUTO");
    expect(parsed.solar.panelW).toBe(550);
    expect(parsed.solar.roofMult).toBe(1.35);
    expect(parsed.battery.chemistry).toBe("LFP");
    expect(parsed.finance.years).toBe(25);
  });

  it("P1-NULL: billing on a null rate fails with TARIFF_INCOMPLETE", () => {
    const msedcl = DiscomPackSchema.parse(readFixture("discom-msedcl.json"));
    expect(() => assertCompleteTariff(msedcl)).toThrow(/TARIFF_INCOMPLETE/);
    expect(DiscomPackSchema.safeParse(readFixture("discom-fixt.json")).success).toBe(true);
    expect(DiscomPackSchema.safeParse(readFixture("discom-mpmkvvcl.json")).success).toBe(true);
    expect(PincodeSchema.safeParse(readFixture("pincode-462016.json")).success).toBe(true);
    expect(PincodeSchema.safeParse(readFixture("pincode-dual.json")).success).toBe(true);
  });
});
