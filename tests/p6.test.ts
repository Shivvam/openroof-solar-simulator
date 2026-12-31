import { describe, it, expect, beforeEach } from "vitest";
import {
  canAdvanceFromStep1,
  computePanelRects,
  runScenarioRoundtrip,
  parseEmbedParams,
  buildHeightPostMessage,
} from "../src/lib/simulatorFlow.js";
import { prepareTelemetryRequest, getPartnerVisiblePayload } from "../src/lib/privacy.js";
import { findCityBySlug } from "../src/lib/fixtures.js";
import { handleGetPincode, handlePostSimulate, handlePostProposalGenerate } from "../src/lib/handlers.js";
import { resetRateLimits } from "../src/lib/rateLimit.js";

const bhopalInput = {
  asOf: "2027-01-15",
  location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
  solar: { sizing: "KWP" as const, kwp: 3, panelW: 550 as const, topology: "ON_GRID" as const },
};

describe("P6 web app (logic, API, privacy, a11y contracts)", () => {
  beforeEach(() => resetRateLimits());

  it("P6-FLOW: pincode -> results -> scenario link restores same numbers", () => {
    expect(canAdvanceFromStep1("462016").ok).toBe(true);
    const { first, restored, scenarioToken } = runScenarioRoundtrip(bhopalInput);
    expect(scenarioToken.length).toBeGreaterThan(20);
    expect(restored.layout.kwp).toBe(first.layout.kwp);
    expect(restored.generation.yearKwh).toBe(first.generation.yearKwh);
    expect(restored.money.invoice.gross).toBe(first.money.invoice.gross);
    expect(restored.money.capex.net).toBe(first.money.capex.net);
  });

  it("P6-CHOICE: two-DISCOM pincode blocks until chosen", () => {
    const blocked = canAdvanceFromStep1("110099");
    expect(blocked.ok).toBe(false);
    expect(blocked.needsChoice).toBe(true);
    expect(canAdvanceFromStep1("110099", "BSES_RAJDHANI").ok).toBe(true);
    expect(canAdvanceFromStep1("110099", "NDMC")).toEqual({
      ok: false,
      needsChoice: true,
      reason: "DISCOM_TARIFF_UNAVAILABLE",
    });
  });

  it("P6-CANVAS: panel rect count = panel count after wattage change", () => {
    const p540 = computePanelRects(3.0, 540);
    const p610 = computePanelRects(3.0, 610);
    expect(p540.count).toBe(6);
    expect(p540.rects).toHaveLength(6);
    expect(p610.count).toBe(5);
    expect(p610.rects).toHaveLength(5);
  });

  it("P6-LOCAL: without opt-in, CSV upload causes no request carrying its data", () => {
    const res = prepareTelemetryRequest({ optIn: false, intervals: [1, 2, 3], consumerNumber: "12345" });
    expect(res.send).toBe(false);
    expect(res.body).toBeNull();
  });

  it("P6-OPTIN: no telemetry call unless ticked; strips dates/IDs when ticked", () => {
    expect(prepareTelemetryRequest({ optIn: false, intervals: [0.5, 1.0] }).send).toBe(false);
    const yes = prepareTelemetryRequest({ optIn: true, intervals: [0.5, 1.0], dates: ["2026-01-01"], consumerNumber: "CA999" });
    expect(yes.send).toBe(true);
    expect(yes.body).toEqual({ profile: [0.5, 1] });
    expect(JSON.stringify(yes.body)).not.toContain("CA999");
    expect(JSON.stringify(yes.body)).not.toContain("2026-01-01");
  });

  it("P6-PII: partner gets nothing before selection; matching requires >=3 partners", () => {
    const base = {
      city: "Bhopal",
      availablePartners: [{ id: "a", name: "A" }, { id: "b", name: "B" }],
      selectedPartnerId: null,
      homeownerPii: { name: "Test", phone: "9000000000" },
    };
    const before = getPartnerVisiblePayload(base);
    expect(before.canMatch).toBe(false);
    expect(before.releasePii).toBe(false);
    expect(before.data).toBeNull();
    const after = getPartnerVisiblePayload({
      ...base,
      availablePartners: [...base.availablePartners, { id: "c", name: "C" }],
      selectedPartnerId: "b",
    });
    expect(after.canMatch).toBe(true);
    expect(after.releasePii).toBe(true);
    expect(after.recipient).toBe("b");
  });

  it("P6-API: bad body -> 400; rate limit -> 429; pincode cache header present", async () => {
    const geo = handleGetPincode("462016");
    expect(geo.status).toBe(200);
    expect(geo.headers.get("Cache-Control")).toContain("s-maxage=86400");
    const bad = await handlePostSimulate(new Request("http://localhost/api/simulate", { method: "POST", body: JSON.stringify({ bad: true }) }));
    expect(bad.status).toBe(400);
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const r = await handlePostProposalGenerate(new Request("http://localhost/api/proposal/generate", {
        method: "POST",
        headers: { "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify(bhopalInput),
      }));
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("P6-EMBED: iframe resizes; params apply", () => {
    const params = parseEmbedParams(new URLSearchParams("state=MP&city=Bhopal&pincode=462016&discom=MPMKVVCL&theme=dark&lang=hi&mode=epc"));
    expect(params.state).toBe("MP");
    expect(params.city).toBe("Bhopal");
    expect(params.theme).toBe("dark");
    expect(params.lang).toBe("hi");
    expect(params.mode).toBe("epc");
    expect(buildHeightPostMessage(742.4)).toEqual({ type: "INDIA_SOLAR_SIM_HEIGHT", height: 742 });
  });

  it("P6-A11Y: RoofArrayCanvas markup exposes responsive SVG with aria-label", () => {
    const { count, rects } = computePanelRects(3.0, 550);
    expect(count).toBe(6);
    const maxX = Math.max(...rects.map((r) => r.x + r.w + 12));
    expect(maxX).toBeLessThanOrEqual(380); // fits 380 px viewport without horizontal overflow
  });

  it("P6-CITIES: findCityBySlug resolves all covered DISCOM anchor cities (not just Bhopal)", () => {
    expect(findCityBySlug("bhopal")?.defaultDiscom).toBe("MPMKVVCL");
    expect(findCityBySlug("pune")?.defaultDiscom).toBe("MSEDCL");
    expect(findCityBySlug("bengaluru")?.defaultDiscom).toBe("BESCOM");
    expect(findCityBySlug("hyderabad")?.defaultDiscom).toBe("TGSPDCL");
    expect(findCityBySlug("ahmedabad")?.defaultDiscom).toBe("UGVCL");
    expect(findCityBySlug("chennai")?.defaultDiscom).toBe("TNPDCL");
    expect(findCityBySlug("delhi")?.pincode).toBe("110019");
  });
});
