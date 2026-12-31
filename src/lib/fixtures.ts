import { DiscomPackSchema, PincodeSchema, type DiscomPack, type Pincode } from "@india-solar/engine";
import fixtJson from "../../fixtures/discom-fixt.json" with { type: "json" };
import bhopalJson from "../../fixtures/pincode-462016.json" with { type: "json" };
import dualJson from "../../fixtures/pincode-dual.json" with { type: "json" };
import { DISCOM_ANCHORS_V2, UNIVERSAL_DISCOM_PACKS, universalToDiscomPack } from "./v2DiscomRegistry.js";

const V2_ADAPTED: Record<string, DiscomPack> = Object.fromEntries(
  Object.values(UNIVERSAL_DISCOM_PACKS).map((u) => [u.id, universalToDiscomPack(u)]),
);

export const FIXTURE_DISCOMS: Record<string, DiscomPack> = {
  FIXT: DiscomPackSchema.parse(fixtJson),
  ...V2_ADAPTED,
};

export const FIXTURE_PINCODES: Record<string, Pincode> = {
  "462016": {
    ...PincodeSchema.parse(bhopalJson),
    meta: {
      vintage: "2026-12-30", from: "2026-04-01", until: "2027-03-31", tier: 1,
      citation: "MPMKVVCL Bhopal Tier-1 anchor; May 2025 smart/net meter lab testing fees incl. GST (1-Ph ₹4,150, 3-Ph whole-current ₹7,720)",
      confidence: "HIGH",
    },
    lat: 23.2189, lon: 77.4226, sunHours: 5.16, yieldPerKwp: 1598,
    meterFee: { p1: 4150, p3: 7720 },
  },
  "110099": PincodeSchema.parse(dualJson),
};

export function lookupPincode(code: string): Pincode | null {
  return FIXTURE_PINCODES[code] ?? null;
}

export function lookupDiscom(id: string): DiscomPack | null {
  return FIXTURE_DISCOMS[id] ?? null;
}

export function hasCompleteDiscomTariff(pack: DiscomPack | null): boolean {
  return Boolean(
    pack &&
      pack.slabs.length > 0 &&
      pack.slabs.every((s) => s.rate !== null && s.rate !== undefined),
  );
}

export function listSimulatableDiscoms(): DiscomPack[] {
  return Object.values(FIXTURE_DISCOMS)
    .filter((d) => d.id !== "FIXT" && d.status !== "FIXTURE" && hasCompleteDiscomTariff(d))
    .sort((a, b) => a.state.localeCompare(b.state) || a.id.localeCompare(b.id));
}

/** Representative location record when a user chooses by DISCOM without entering a pincode. */
export function buildDefaultLocationForDiscom(discomId: string): Pincode | null {
  const pack = lookupDiscom(discomId);
  const anchor = DISCOM_ANCHORS_V2[discomId];
  if (!pack || !anchor || !hasCompleteDiscomTariff(pack)) return null;
  return {
    meta: { vintage: "2026-12-30", from: "2026-04-01", until: "2027-03-31", tier: 3, citation: `Representative ${discomId} anchor (${anchor.city})`, confidence: "MEDIUM" },
    pincode: anchor.pincode, city: anchor.city, district: anchor.district, state: pack.state,
    lat: anchor.lat, lon: anchor.lon, climate: anchor.climate, tier: anchor.tier,
    sunHours: anchor.sunHours, yieldPerKwp: anchor.yieldPerKwp,
    discomIds: [pack.id], defaultDiscom: pack.id, needsChoice: false,
    deemedKw: pack.metering.deemedKw, meterFee: pack.metering.meterFee, capexMult: anchor.capexMult,
  };
}

export function listAvailablePincodes(): Pincode[] {
  return Object.values(FIXTURE_PINCODES);
}

export function listAvailableDiscoms(): DiscomPack[] {
  return Object.values(FIXTURE_DISCOMS);
}

export function findCityBySlug(slug: string): Pincode | null {
  const norm = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [discomId, anchor] of Object.entries(DISCOM_ANCHORS_V2)) {
    const cityNorm = anchor.city.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cityNorm === norm || (norm === "delhi" && cityNorm === "newdelhi")) {
      const loc = buildDefaultLocationForDiscom(discomId);
      if (loc) return loc;
    }
  }
  return Object.values(FIXTURE_PINCODES).find(
    (p) => p.city.toLowerCase().replace(/[^a-z0-9]/g, "") === norm,
  ) ?? null;
}

export function findStateBySlug(slug: string): { code: string; name: string; capital: Pincode; discoms: DiscomPack[] } | null {
  const map: Record<string, { code: string; name: string; pin?: string; anchorDiscom?: string }> = {
    "madhya-pradesh": { code: "MP", name: "Madhya Pradesh", pin: "462016" },
    mp: { code: "MP", name: "Madhya Pradesh", pin: "462016" },
    delhi: { code: "DL", name: "Delhi", pin: "110099" },
    dl: { code: "DL", name: "Delhi", pin: "110099" },
    maharashtra: { code: "MH", name: "Maharashtra", anchorDiscom: "MSEDCL" },
    mh: { code: "MH", name: "Maharashtra", anchorDiscom: "MSEDCL" },
    telangana: { code: "TG", name: "Telangana", anchorDiscom: "TGSPDCL" },
    tg: { code: "TG", name: "Telangana", anchorDiscom: "TGSPDCL" },
    karnataka: { code: "KA", name: "Karnataka", anchorDiscom: "BESCOM" },
    ka: { code: "KA", name: "Karnataka", anchorDiscom: "BESCOM" },
    gujarat: { code: "GJ", name: "Gujarat", anchorDiscom: "UGVCL" },
    gj: { code: "GJ", name: "Gujarat", anchorDiscom: "UGVCL" },
    "tamil-nadu": { code: "TN", name: "Tamil Nadu", anchorDiscom: "TNPDCL" },
    tn: { code: "TN", name: "Tamil Nadu", anchorDiscom: "TNPDCL" },
    kerala: { code: "KL", name: "Kerala", anchorDiscom: "KSEB" },
    kl: { code: "KL", name: "Kerala", anchorDiscom: "KSEB" },
  };
  const hit = map[slug.toLowerCase()];
  if (!hit) return null;
  const capital = hit.pin ? FIXTURE_PINCODES[hit.pin] : (hit.anchorDiscom ? buildDefaultLocationForDiscom(hit.anchorDiscom) : null);
  if (!capital) return null;
  const discoms = Object.values(FIXTURE_DISCOMS)
    .filter((d) => d.state === hit.code && d.id !== "FIXT")
    .sort((a, b) => a.id.localeCompare(b.id));
  return { code: hit.code, name: hit.name, capital, discoms };
}
