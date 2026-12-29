import { DiscomPackSchema, PincodeSchema, type DiscomPack, type Pincode } from "@india-solar/engine";
import fixtJson from "../../fixtures/discom-fixt.json" with { type: "json" };
import mpmkJson from "../../fixtures/discom-mpmkvvcl.json" with { type: "json" };
import msedclJson from "../../fixtures/discom-msedcl.json" with { type: "json" };
import tgspdclJson from "../../data/discoms/TG/TGSPDCL.json" with { type: "json" };
import bhopalJson from "../../fixtures/pincode-462016.json" with { type: "json" };
import dualJson from "../../fixtures/pincode-dual.json" with { type: "json" };

export const FIXTURE_DISCOMS: Record<string, DiscomPack> = {
  FIXT: DiscomPackSchema.parse(fixtJson),
  MPMKVVCL: DiscomPackSchema.parse(mpmkJson),
  MSEDCL: DiscomPackSchema.parse(msedclJson),
  TGSPDCL: DiscomPackSchema.parse(tgspdclJson),
  BSES_RAJDHANI: { ...DiscomPackSchema.parse(fixtJson), id: "BSES_RAJDHANI", state: "DL", regulator: "DERC", tariffRef: "DERC-SYNTHETIC-FIXTURE" },
  NDMC: { ...DiscomPackSchema.parse(fixtJson), id: "NDMC", state: "DL", regulator: "DERC", tariffRef: "DERC-SYNTHETIC-FIXTURE" },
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

export function listAvailablePincodes(): Pincode[] {
  return Object.values(FIXTURE_PINCODES);
}

export function listAvailableDiscoms(): DiscomPack[] {
  return Object.values(FIXTURE_DISCOMS);
}

export function findCityBySlug(slug: string): Pincode | null {
  const norm = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
  return Object.values(FIXTURE_PINCODES).find(
    (p) => p.city.toLowerCase().replace(/[^a-z0-9]/g, "") === norm,
  ) ?? null;
}

export function findStateBySlug(slug: string): { code: string; name: string; capital: Pincode; discoms: DiscomPack[] } | null {
  const map: Record<string, { code: string; name: string; pin: string }> = {
    "madhya-pradesh": { code: "MP", name: "Madhya Pradesh", pin: "462016" },
    mp: { code: "MP", name: "Madhya Pradesh", pin: "462016" },
    delhi: { code: "DL", name: "Delhi", pin: "110099" },
    dl: { code: "DL", name: "Delhi", pin: "110099" },
  };
  const hit = map[slug.toLowerCase()];
  if (!hit) return null;
  const capital = FIXTURE_PINCODES[hit.pin];
  if (!capital) return null;
  const discoms = Object.values(FIXTURE_DISCOMS).filter((d) => d.state === hit.code);
  return { code: hit.code, name: hit.name, capital, discoms };
}
