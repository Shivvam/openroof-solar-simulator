import { DiscomPackSchema, PincodeSchema, type DiscomPack, type Pincode } from "@india-solar/engine";
import fixtJson from "../../../../fixtures/discom-fixt.json" with { type: "json" };
import mpmkJson from "../../../../fixtures/discom-mpmkvvcl.json" with { type: "json" };
import msedclJson from "../../../../fixtures/discom-msedcl.json" with { type: "json" };
import bhopalJson from "../../../../fixtures/pincode-462016.json" with { type: "json" };
import dualJson from "../../../../fixtures/pincode-dual.json" with { type: "json" };

export const FIXTURE_DISCOMS: Record<string, DiscomPack> = {
  FIXT: DiscomPackSchema.parse(fixtJson),
  MPMKVVCL: DiscomPackSchema.parse(mpmkJson),
  MSEDCL: DiscomPackSchema.parse(msedclJson),
  BSES_RAJDHANI: { ...DiscomPackSchema.parse(fixtJson), id: "BSES_RAJDHANI", state: "DL", regulator: "DERC" },
  NDMC: { ...DiscomPackSchema.parse(fixtJson), id: "NDMC", state: "DL", regulator: "DERC" },
};

export const FIXTURE_PINCODES: Record<string, Pincode> = {
  "462016": PincodeSchema.parse(bhopalJson),
  "110099": PincodeSchema.parse(dualJson),
};

export function lookupPincode(code: string): Pincode | null {
  return FIXTURE_PINCODES[code] ?? null;
}

export function lookupDiscom(id: string): DiscomPack | null {
  return FIXTURE_DISCOMS[id] ?? null;
}
