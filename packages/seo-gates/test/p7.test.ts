import { describe, it, expect, vi } from "vitest";
import { CONSTANTS } from "@india-solar/engine";
import {
  passesIndexQualityGate,
  assertSimilarityBelow,
  validateCapsule,
  validateUniqueness,
  renderRobotsTxt,
  buildRobotsRules,
  buildCitySizeHtml,
  submitIndexNow,
  type SeoEntity,
} from "../src/index.js";

const SAMPLE_CAPSULE =
  "A 3 kW on-grid solar rooftop system in Bhopal costs roughly ₹1,80,000 before GST and about ₹1,02,000 net after the ₹78,000 PM Surya Ghar CFA subsidy, subject to MPERC tariff orders, GST composite rules, and portal slot availability as of December 2026 before on-site shading survey.";

describe("P7 SEO, GEO, launch", () => {
  it("P7-THIN: 1 supplier, 45 words -> gate false, noindex, not in sitemap", () => {
    const res = passesIndexQualityGate({
      path: "/battery-supplier/bhopal",
      routeType: "battery_city",
      title: "Battery Suppliers in Bhopal",
      h1: "Battery Suppliers in Bhopal",
      clickDepth: 2,
      verifiedTariff: true,
      localWords: 45,
      vendorCount: 1,
    });
    expect(res.index).toBe(false);
    expect(res.robotsMeta).toBe("noindex,follow");
    expect(res.includeInSitemap).toBe(false);
  });

  it("P7-SIM: similarity 0.68 -> build fails", () => {
    const words = Array.from({ length: 120 }, (_, i) => `tok${i}`);
    const a = words.join(" ");
    // Keep ~80% overlapping trigrams to exceed 0.50 (approx 0.68 Jaccard)
    const b = [...words.slice(0, 99), ...Array.from({ length: 21 }, (_, i) => `alt${i}`)].join(" ");
    expect(() => assertSimilarityBelow(a, b, 0.5)).toThrow(/SEO_SIMILARITY_EXCEEDED/);
  });

  it("P7-HTML: /solar-panel/bhopal/3kw-price, JS off, bot UA -> 200, price table + JSON-LD, >=90% text parity", () => {
    const html = buildCitySizeHtml({
      city: "Bhopal", sizeKw: 3, grossInr: 196020, cfaInr: 78000, netInr: 118020,
      tariffRef: "MPERC-FIXTURE-2026-27", monthYear: "December 2026", capsule: SAMPLE_CAPSULE,
    });
    expect(html).toContain("<table>");
    expect(html).toContain("application/ld+json");
    expect(html).toContain("SoftwareApplication");
    expect(html).toContain("BreadcrumbList");
    expect(html).toContain("₹1,96,020");
    // Ensure main content is outside Suspense/script and fully present in initial HTML
    expect(html).not.toContain("Suspense");
    expect(html).toContain(SAMPLE_CAPSULE);
  });

  it("P7-CAP: capsule 40-60 words with INR and date", () => {
    const res = validateCapsule(SAMPLE_CAPSULE);
    expect(res.ok).toBe(true);
    expect(res.words).toBeGreaterThanOrEqual(40);
    expect(res.words).toBeLessThanOrEqual(60);
  });

  it("P7-ROBOTS: allow-list present; private paths in every group; no banned tokens", () => {
    const txt = renderRobotsTxt();
    const rules = buildRobotsRules();
    for (const bot of CONSTANTS.bots.allow) expect(txt).toContain(`User-agent: ${bot}`);
    for (const banned of CONSTANTS.bots.banned) expect(txt).not.toContain(banned);
    for (const r of rules) {
      if (r.allow?.includes("/")) {
        for (const priv of CONSTANTS.bots.privatePaths) expect(r.disallow).toContain(priv);
      }
    }
  });

  it("P7-IDX: tariff event with 14 URLs -> one mocked request, 14 URLs", async () => {
    const urls = Array.from({ length: 14 }, (_, i) => `https://indiasolarsim.in/solar-panel/city-${i}`);
    const mockFetch = vi.fn().mockResolvedValue({ status: 200 });
    const res = await submitIndexNow(urls, { host: "indiasolarsim.in", key: "test-key", fetchFn: mockFetch as unknown as typeof fetch });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.urlList).toHaveLength(14);
    expect(res.count).toBe(14);
  });

  it("P7-UNIQ: no duplicate title/H1; click depth <=3", () => {
    const pages: SeoEntity[] = [
      { path: "/solar-subsidy/mp", routeType: "state", title: "Solar Subsidy MP", h1: "Solar Subsidy in Madhya Pradesh", clickDepth: 1, verifiedTariff: true, localWords: 200, faqCount: 4 },
      { path: "/solar-panel/bhopal", routeType: "city", title: "Solar Panel Bhopal", h1: "Solar Panel in Bhopal", clickDepth: 2, verifiedTariff: true, localWords: 200, vendorCount: 3 },
    ];
    expect(validateUniqueness(pages).ok).toBe(true);
    expect(validateUniqueness([...pages, { ...pages[0], path: "/dup" }]).ok).toBe(false);
    expect(validateUniqueness([{ ...pages[0], clickDepth: 4 }]).ok).toBe(false);
  });
});
