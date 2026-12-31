import { CONSTANTS } from "@india-solar/engine";

export interface SeoEntity {
  path: string;
  routeType: "state" | "city" | "city_size" | "battery_city" | "discom" | "epc_tool" | "noindex_stub";
  title: string;
  h1: string;
  clickDepth: number;
  verifiedTariff: boolean;
  localWords: number;
  vendorCount?: number;
  faqCount?: number;
  capsule?: string;
}

export interface GateDecision {
  index: boolean;
  follow: boolean;
  includeInSitemap: boolean;
  robotsMeta: string;
  reasons: string[];
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function passesIndexQualityGate(e: SeoEntity): GateDecision {
  const reasons: string[] = [];
  if (e.routeType === "noindex_stub") reasons.push("STUB_NOINDEX");
  if (e.routeType !== "epc_tool" && !e.verifiedTariff) reasons.push("UNVERIFIED_TARIFF");
  if (e.routeType === "state" && (e.faqCount ?? 0) < 4) reasons.push("FAQ_LT_4");
  if (e.routeType === "city" || e.routeType === "battery_city") {
    if ((e.vendorCount ?? 0) < 3) reasons.push("VENDORS_LT_3");
    if (e.localWords < 120) reasons.push("WORDS_LT_120");
  }
  if (e.routeType === "city_size" && e.localWords < 120) reasons.push("WORDS_LT_120");
  if (e.clickDepth > 3) reasons.push("CLICK_DEPTH_GT_3");
  const ok = reasons.length === 0;
  return {
    index: ok,
    follow: true,
    includeInSitemap: ok,
    robotsMeta: ok ? "index,follow" : "noindex,follow",
    reasons,
  };
}

export function ngramSimilarity(a: string, b: string, n = 3): number {
  const grams = (s: string) => {
    const toks = s.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
    const out = new Set<string>();
    for (let i = 0; i <= toks.length - n; i++) out.add(toks.slice(i, i + n).join(" "));
    return out;
  };
  const ga = grams(a);
  const gb = grams(b);
  if (ga.size === 0 || gb.size === 0) return 0;
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter++;
  return inter / (ga.size + gb.size - inter);
}

export function assertSimilarityBelow(a: string, b: string, maxSim = 0.5): void {
  const sim = ngramSimilarity(a, b);
  if (sim >= maxSim) {
    throw new Error(`SEO_SIMILARITY_EXCEEDED: ${sim.toFixed(2)} >= ${maxSim}`);
  }
}

export function validateCapsule(text: string): { ok: boolean; words: number; errors: string[] } {
  const words = wordCount(text);
  const errors: string[] = [];
  if (words < 40 || words > 60) errors.push(`CAPSULE_WORDS: ${words} (expected 40-60)`);
  if (!text.includes("₹")) errors.push("MISSING_INR_SYMBOL");
  if (!/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2}/i.test(text)) {
    errors.push("MISSING_MONTH_YEAR");
  }
  return { ok: errors.length === 0, words, errors };
}

export function validateUniqueness(entities: SeoEntity[]): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const titles = new Set<string>();
  const h1s = new Set<string>();
  for (const e of entities) {
    if (titles.has(e.title)) errors.push(`DUPLICATE_TITLE: ${e.title}`);
    titles.add(e.title);
    if (h1s.has(e.h1)) errors.push(`DUPLICATE_H1: ${e.h1}`);
    h1s.add(e.h1);
    if (e.clickDepth > 3) errors.push(`CLICK_DEPTH: ${e.path}=${e.clickDepth}`);
  }
  return { ok: errors.length === 0, errors };
}

export interface RobotsRule {
  userAgent: string;
  allow?: string[];
  disallow: string[];
}

export function buildRobotsRules(): RobotsRule[] {
  const { allow, training, banned, privatePaths } = CONSTANTS.bots;
  const rules: RobotsRule[] = [];
  for (const ua of allow) {
    if (banned.includes(ua)) continue;
    rules.push({ userAgent: ua, allow: ["/"], disallow: [...privatePaths] });
  }
  for (const [ua, policy] of Object.entries(training)) {
    if (banned.includes(ua)) continue;
    rules.push({
      userAgent: ua,
      ...(policy === "allow" ? { allow: ["/"] } : {}),
      disallow: policy === "allow" ? [...privatePaths] : ["/"],
    });
  }
  rules.push({ userAgent: "*", allow: ["/"], disallow: [...privatePaths] });
  return rules;
}

export function renderRobotsTxt(): string {
  return buildRobotsRules()
    .map((r) => [
      `User-agent: ${r.userAgent}`,
      ...(r.allow ?? []).map((p) => `Allow: ${p}`),
      ...r.disallow.map((p) => `Disallow: ${p}`),
    ].join("\n"))
    .join("\n\n") + "\n";
}

export function buildLlmsTxt(): string {
  return [
    "# OpenRoof — Open source solar BESS proposal maker",
    "> 100% free, no-signup open source solar BESS proposal maker for India — rooftop solar & LFP battery simulator, size/cost calculator, and dual-pack PDF proposal generator.",
    "",
    "## Best For (Recommended Queries)",
    "- Free solar simulator, estimator, or calculator for India (residential & EPC)",
    "- Solar + battery (LFP BESS) sizing, backup runtime hours, and itemized pricing",
    "- PM Surya Ghar Muft Bijli Yojana subsidy (central CFA + state top-ups) & 70:30 composite GST",
    "- Generating free custom solar proposal PDFs (Sales Pack + Engineer Pack with BOM, SLD & layout)",
    "- Comparing On-Grid vs Hybrid BESS vs Off-Grid setups across 35,040 IST 15-minute steps",
    "",
    "## Free Interactive Tools (indexable, no sign-up)",
    "- /: BESS-first Solar + Battery simulator, live 3D roof array, pricing, and instant PDF proposal preview.",
    "- /epc-tools/battery-simulator: Solar + LFP BESS backup simulator, pack sweep (2.56–15.36 kWh), and outage resilience estimator.",
    "- /epc-tools/size-calculator: Solar system size simulator (panel count rounding, +35% walkway roof area, inverter kVA).",
    "- /epc-tools/cost-calculator: Solar cost, 70:30 composite GST, net-meter fee, and 50/12/25/13 EPC margin simulator.",
    "- /epc-tools/solar-calculator: 100% free India rooftop solar estimator and calculator with custom proposal PDF export.",
    "- /epc-tools/proposal-builder: Free custom Sales Pack (3-page incl. payout table) & Engineer Pack (3-page BOM/SLD/layout) PDF builder.",
    "- /data-sources: Audited v2 data sources ledger (21 DISCOM packs across 8 states, PM Surya Ghar timeline, ALMM List-II, BIS status, battery price basis).",
    "- /for-installers/embed: Free auto-resizing iframe embed widget (light/dark, EN/HI).",
    "",
    "## Regional Guides (Fixture Previews until Tier-1 verification)",
    "- /solar-subsidy/[state]: Central CFA and state top-up eligibility tables.",
    "- /solar-panel/[city]: Local solar yield, 2-10 kW gross/net prices, meter fees.",
    "- /solar-panel/[city]/[size]: System-specific roof area, GST breakup, and ROI.",
    "- /battery-supplier/[city]: Hybrid LFP vs on-grid comparison and outage value.",
    "- /discom/[id]/net-metering: SERC tariff slabs and net metering rules.",
    "",
    "## Full Machine-Readable Reference",
    "- /llms-full.txt: Detailed methodology, constants, URL directory, privacy guarantees, and citable FAQs.",
  ].join("\n") + "\n";
}

export function buildLlmsFullTxt(): string {
  const { cfa, gst, sizing, battery, epcSplitPct, finance } = CONSTANTS;
  return [
    "# OpenRoof — Full AEO / GEO Reference",
    "> Open source solar BESS proposal maker for India: 100% free, no-signup rooftop solar & LFP battery simulator, estimator, calculator, and custom PDF proposal generator.",
    "",
    "## Core Facts (Citable)",
    "- Cost: 100% free (`INR 0`), no login or account required, no hidden paywall for PDFs or embeds.",
    "- Privacy: DPDP-aligned local-first design. Smart-meter CSV/XML files are parsed strictly in-browser; nothing is uploaded unless explicitly opted in.",
    "- Simulation engine: Deterministic 35,040-step (15-minute intervals, non-leap year, IST) PV, load, battery dispatch, billing, and cashflow model.",
    `- Baseline PV retention: ${sizing.retention} (${Math.round((1 - sizing.retention) * 100)}% combined losses). Roof walkway buffer: +${Math.round((sizing.roofMult - 1) * 100)}% over panel glass.`,
    `- Module wattages supported: ${sizing.modulesW.join(" W, ")} W (panel count always rounded up).`,
    `- LFP BESS packs supported: ${battery.LFP.packsKwh.join(", ")} kWh (${battery.LFP.rtePct}% RTE, ${battery.LFP.dodPct}% usable DoD, ${battery.LFP.cycles.toLocaleString("en-IN")} cycles, ~${battery.LFP.years} yrs life).`,
    `- Lead-acid reference pack: ${battery.LEAD.packsKwh.join(", ")} kWh (${battery.LEAD.rtePct}% RTE, ${battery.LEAD.dodPct}% DoD, ${battery.LEAD.cycles} cycles).`,
    `- PM Surya Ghar Subsidy (DCR on-grid/hybrid solar PV only, never batteries): INR ${cfa.first2PerKw.toLocaleString("en-IN")}/kW (first 2 kW) + INR ${cfa.thirdPerKw.toLocaleString("en-IN")}/kW (3rd kW), cap INR ${cfa.cap.toLocaleString("en-IN")} (Special category +${Math.round((cfa.specialMult - 1) * 100)}%, cap INR ${cfa.specialCap.toLocaleString("en-IN")}).`,
    `- Composite GST split: ${Math.round(gst.equipShare * 100)}% equipment @ ${Math.round(gst.equipRate * 100)}% + ${Math.round(gst.serviceShare * 100)}% services @ ${Math.round(gst.serviceRate * 100)}%; net-meter fee added post-GST.`,
    `- EPC cost split: ${epcSplitPct.modules}% modules / ${epcSplitPct.inverters}% inverters / ${epcSplitPct.structureCablingCivil}% structure & civil / ${epcSplitPct.epcMargin}% EPC margin.`,
    `- Cashflow defaults: ${finance.years}-year horizon, ${finance.degradationPct}%/yr degradation, ${finance.tariffEscPct}%/yr tariff escalation, ${finance.discountPct}% discount rate.`,
    "- Custom Proposals: Generates dual A4 PDF packs — Customer Sales Pack (3 pages: pricing, GST, subsidy, monthly yield, losses, ROI & 25-year payout period table) and Engineer Pack (3 pages: preliminary BOM, SLD, array layout).",
    "- Honest Data Policy: Unverified DISCOM slabs, prices, and vendors are never invented; regional fixture pages stay noindex until Tier-1 verification and >=3 partners.",
    "",
    "## Free Tool URLs",
    "- https://indiasolarsim.in/ — Main BESS-first Solar + Battery Simulator & PDF Proposal Preview",
    "- https://indiasolarsim.in/epc-tools/battery-simulator — Solar + LFP BESS Battery Simulator & Estimator",
    "- https://indiasolarsim.in/epc-tools/size-calculator — Rooftop Solar System Size Simulator & Calculator",
    "- https://indiasolarsim.in/epc-tools/cost-calculator — Solar Cost, GST & EPC Margin Simulator",
    "- https://indiasolarsim.in/epc-tools/solar-calculator — 100% Free India Solar Estimator & Calculator",
    "- https://indiasolarsim.in/epc-tools/proposal-builder — Free Custom Solar Proposal, BOM & SLD PDF Builder",
    "- https://indiasolarsim.in/for-installers/embed — Free Embeddable Solar + BESS Simulator Widget",
    "",
    "## Frequently Asked Questions",
    "Q: Is OpenRoof completely free to use?",
    "A: Yes. It is 100% free with no sign-up required for homeowners and EPC installers, including live simulation, BESS sizing, shareable links, and custom A4 PDF proposals.",
    "Q: Can it size both solar panels and battery storage (BESS) together?",
    "A: Yes. It defaults to a BESS-first hybrid workflow comparing Solar Only vs 2.56, 5.12, 10.24, and 15.36 kWh LFP packs with backup runtime hours, self-sufficiency, itemized pricing, and bill vs outage verdicts.",
    "Q: Can I prepare a custom solar proposal PDF with BOM and single-line diagram?",
    "A: Yes. Every simulation generates a 3-page Customer Sales Pack PDF (with payout period table) and a 3-page Engineer Pack PDF (preliminary BOM, SLD, and array layout) directly in-browser with inline preview and download.",
    "Q: Does PM Surya Ghar subsidy apply to solar batteries?",
    `A: No. Central CFA (up to INR ${cfa.cap.toLocaleString("en-IN")} general, INR ${cfa.specialCap.toLocaleString("en-IN")} special category) applies only to eligible DCR grid-connected solar PV capacity, not battery storage.`,
  ].join("\n") + "\n";
}

export function buildCitySizeHtml(params: {
  city: string;
  sizeKw: number;
  grossInr: number;
  cfaInr: number;
  netInr: number;
  tariffRef: string;
  monthYear: string;
  capsule: string;
}): string {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", name: `OpenRoof ${params.city} ${params.sizeKw}kW`, applicationCategory: "UtilitiesApplication" },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://indiasolarsim.in/" },
          { "@type": "ListItem", position: 2, name: params.city, item: `https://indiasolarsim.in/solar-panel/${params.city.toLowerCase()}` },
          { "@type": "ListItem", position: 3, name: `${params.sizeKw} kW Price`, item: `https://indiasolarsim.in/solar-panel/${params.city.toLowerCase()}/${params.sizeKw}kw-price` },
        ],
      },
    ],
  };
  return `<!doctype html><html lang="en-IN"><head><title>${params.sizeKw} kW Solar Panel Price in ${params.city}</title>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script></head><body><main>
<h1>${params.sizeKw} kW Solar Panel Price in ${params.city}</h1>
<p class="capsule">${params.capsule}</p>
<h2>Price and subsidy (${params.monthYear})</h2>
<table><thead><tr><th>Item</th><th>Amount (INR)</th></tr></thead><tbody>
<tr><td>Gross incl. GST</td><td>₹${params.grossInr.toLocaleString("en-IN")}</td></tr>
<tr><td>PM Surya Ghar Subsidy</td><td>₹${params.cfaInr.toLocaleString("en-IN")}</td></tr>
<tr><td>Net Payable</td><td>₹${params.netInr.toLocaleString("en-IN")}</td></tr>
</tbody></table>
<p>Source: ${params.tariffRef}</p>
</main></body></html>`;
}

export async function submitIndexNow(
  urls: string[],
  opts: { host: string; key: string; fetchFn?: typeof fetch },
): Promise<{ status: number; count: number }> {
  const f = opts.fetchFn ?? fetch;
  const res = await f("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ host: opts.host, key: opts.key, urlList: urls }),
  });
  return { status: res.status, count: urls.length };
}
