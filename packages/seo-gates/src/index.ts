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
    "# India Solar Sim",
    "> India-only rooftop solar, battery, subsidy (PM Surya Ghar), GST, and DISCOM tariff simulator.",
    "",
    "## Key Sections",
    "- /solar-subsidy/[state]: Central CFA and state top-up eligibility tables.",
    "- /solar-panel/[city]: Local solar yield, 2-10 kW gross/net prices, meter fees.",
    "- /solar-panel/[city]/[size]: System-specific roof area, GST breakup, and ROI.",
    "- /battery-supplier/[city]: Hybrid LFP vs on-grid comparison and outage value.",
    "- /discom/[id]/net-metering: Verified SERC tariff slabs and net metering rules.",
    "- /epc-tools/[tool]: Free size, cost, and proposal builders for EPCs.",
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
      { "@type": "SoftwareApplication", name: `India Solar Sim ${params.city} ${params.sizeKw}kW`, applicationCategory: "UtilitiesApplication" },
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
<tr><td>PM Surya Ghar CFA</td><td>₹${params.cfaInr.toLocaleString("en-IN")}</td></tr>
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
