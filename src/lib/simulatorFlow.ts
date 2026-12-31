import {
  InputSchema,
  buildIndiaProposal,
  encodeInputToUrl,
  decodeInputFromUrl,
  sizeIndiaArray,
  type InputRaw,
  type Output,
  type Pincode,
} from "@india-solar/engine";
import { hasCompleteDiscomTariff, lookupDiscom, lookupPincode } from "./fixtures.js";

export function canAdvanceFromStep1(
  pincode: string,
  chosenDiscomId?: string,
  resolvedPin?: Pincode | null,
): { ok: boolean; needsChoice: boolean; reason?: string } {
  const pin = resolvedPin !== undefined ? resolvedPin : lookupPincode(pincode);
  if (!pin) return { ok: false, needsChoice: false, reason: "PINCODE_NOT_FOUND" };
  if (pin.needsChoice && !chosenDiscomId) return { ok: false, needsChoice: true, reason: "DISCOM_CHOICE_REQUIRED" };
  const targetDiscom = chosenDiscomId || pin.defaultDiscom;
  const pack = lookupDiscom(targetDiscom);
  if (!pack || !hasCompleteDiscomTariff(pack)) {
    return { ok: false, needsChoice: pin.needsChoice, reason: "DISCOM_TARIFF_UNAVAILABLE" };
  }
  return { ok: true, needsChoice: pin.needsChoice };
}

export function computePanelRects(kwp: number, panelW: number): { count: number; rects: Array<{ x: number; y: number; w: number; h: number }> } {
  const sz = sizeIndiaArray({ mode: "KWP", kwp, panelW });
  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (let i = 0; i < sz.panels; i++) {
    const r = Math.floor(i / Math.max(1, sz.cols));
    const c = i % Math.max(1, sz.cols);
    rects.push({ x: 12 + c * 36, y: 12 + r * 54, w: 32, h: 48 });
  }
  return { count: sz.panels, rects };
}

export function runScenarioRoundtrip(rawInput: InputRaw): { first: Output; restored: Output; scenarioToken: string } {
  const parsed = InputSchema.parse(rawInput);
  const pin = lookupPincode(parsed.location.pincode);
  const pack = lookupDiscom(parsed.location.discomId);
  if (!pin || !pack) throw new Error("FIXTURE_NOT_FOUND");
  const first = buildIndiaProposal({ input: parsed, pack, pincode: pin });
  const scenarioToken = encodeInputToUrl(parsed);
  const decoded = decodeInputFromUrl(scenarioToken);
  const restored = buildIndiaProposal({ input: decoded, pack, pincode: pin });
  return { first, restored, scenarioToken };
}

export interface EmbedParams {
  state?: string;
  city?: string;
  pincode?: string;
  discom?: string;
  theme?: "light" | "dark";
  accent?: string;
  lang?: "en" | "hi";
  mode?: "homeowner" | "epc";
}

export function parseEmbedParams(search: URLSearchParams): EmbedParams {
  return {
    state: search.get("state") ?? undefined,
    city: search.get("city") ?? undefined,
    pincode: search.get("pincode") ?? undefined,
    discom: search.get("discom") ?? undefined,
    theme: search.get("theme") === "dark" ? "dark" : "light",
    accent: search.get("accent") ?? "#f59e0b",
    lang: search.get("lang") === "hi" ? "hi" : "en",
    mode: search.get("mode") === "epc" ? "epc" : "homeowner",
  };
}

export function buildHeightPostMessage(heightPx: number) {
  return { type: "INDIA_SOLAR_SIM_HEIGHT", height: Math.max(200, Math.round(heightPx)) };
}
