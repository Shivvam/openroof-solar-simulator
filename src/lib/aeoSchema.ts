import { CONSTANTS_V2 } from "@india-solar/engine";
import { SITE_URL } from "./seoData.js";

export interface FaqItem {
  q: string;
  a: string;
}

export function getCoreSimulatorFaqs(): FaqItem[] {
  const { cfa, gst, sizing, battery, scheme } = CONSTANTS_V2;
  return [
    {
      q: "What is OpenRoof and how does it work?",
      a: `OpenRoof is a free, no-signup, open-source (Apache-2.0) solar and battery (BESS) simulator for India. It runs a deterministic 35,040-step IST simulation using published DISCOM tariffs, PM Surya Ghar rules, and ${Math.round(gst.equipShare * 100)}:${Math.round(gst.serviceShare * 100)} solar GST, with missing values flagged instead of guessed.`,
    },
    {
      q: "How do I create a custom solar or battery proposal PDF?",
      a: "Enter your monthly electricity usage (kWh), daily power-cut hours, and pincode or DISCOM. OpenRoof generates two free A4 PDFs directly in your browser: a 3-page Customer Sales Pack (pricing, GST, subsidy, ROI, and 25-year payout table) and a 3-page Engineer Pack (BOM, single-line diagram, and roof layout).",
    },
    {
      q: "How does OpenRoof size solar panels and LFP batteries together?",
      a: `It compares solar-only against LFP battery packs (${battery.LFP.packsKwh.join(", ")} kWh at ${battery.LFP.rtePct}% efficiency and ${battery.LFP.dodPct}% usable capacity) matched to your power-cut hours. You see backup runtime, itemized prices, and separate bill-savings vs outage-backup verdicts.`,
    },
    {
      q: "Does PM Surya Ghar subsidy cover solar batteries?",
      a: `No. Central subsidy (up to ₹${cfa.cap.toLocaleString("en-IN")} general, ₹${cfa.specialCap.toLocaleString("en-IN")} special states, ${cfa.cfaBasis}) applies only to eligible DCR solar panels, not batteries (18% GST, HSN 8507). JanSamarth loan cutoff is ${scheme.janSamarthCutoffDate}; DBT payout SLA is ${scheme.dbtStatutoryDays} days (~${scheme.dbtPracticalDays} days practical). Roof area includes +${Math.round((sizing.roofMult - 1) * 100)}% walkway space.`,
    },
    {
      q: "Are my electricity bills or smart-meter files uploaded?",
      a: "No. Smart-meter CSV and XML files stay inside your browser. No login is needed, and customer names or raw meter readings are stripped from shareable proposal links.",
    },
    {
      q: "Can AI agents or apps call OpenRoof programmatically?",
      a: `Yes. Developers and AI agents can read ${SITE_URL}/openapi.json and ${SITE_URL}/llms-full.txt to call GET /api/geo/pincode/{code}, POST /api/simulate, or POST /api/proposal/generate with no API key required.`,
    },
  ];
}

export function buildSimulatorJsonLd(opts: {
  path: string;
  name: string;
  description: string;
  faqs?: FaqItem[];
}) {
  const pageUrl = `${SITE_URL}${opts.path}`;
  const faqs = opts.faqs ?? getCoreSimulatorFaqs();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: opts.name,
        url: pageUrl,
        description: opts.description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires a modern browser with JavaScript",
        isAccessibleForFree: true,
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        dateModified: CONSTANTS_V2.vintage,
        citation: `${SITE_URL}/data-sources`,
        inLanguage: ["en-IN", "hi-IN"],
        areaServed: { "@type": "Country", name: "India" },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
        },
        featureList: [
          "Free India solar and LFP battery simulator (no sign-up)",
          "Battery backup sizing (2.56 to 15.36 kWh) with runtime hours",
          "Deterministic 35,040-step IST 15-minute simulation",
          "20 simulatable DISCOM tariff packs across 8 Indian states (DL, GJ, KA, KL, MH, MP, TG, TN)",
          "PM Surya Ghar subsidy, state top-up notes, and CBIC 9/2025-IT(Rate) GST breakdown",
          "Dual-pack A4 PDF proposals (Sales Pack + Engineer BOM/SLD Pack)",
          "Browser-local smart-meter CSV/XML parsing",
          `OpenAPI 3.1 endpoints documented at ${SITE_URL}/openapi.json`,
        ],
      },
      {
        "@type": "Organization",
        name: "OpenRoof",
        url: SITE_URL,
        description: "Open-source (Apache-2.0) solar and battery proposal maker for India.",
      },
      {
        "@type": "HowTo",
        name: "How to estimate solar + battery size, cost, and download a PDF proposal",
        totalTime: "PT2M",
        step: [
          { "@type": "HowToStep", name: "Enter monthly usage and power-cut hours", text: "Add your monthly electricity use (kWh) and daily backup hours needed." },
          { "@type": "HowToStep", name: "Choose pincode or DISCOM", text: "Pick your 6-digit pincode or electricity board to apply local sunlight and tariff rules." },
          { "@type": "HowToStep", name: "Compare solar-only and battery sizes", text: "Select any LFP pack (0 to 15.36 kWh) to see itemized cost, backup hours, and bill vs outage verdicts." },
          { "@type": "HowToStep", name: "Download proposal PDFs", text: "Preview and download the 3-page Sales Pack and 3-page Engineer Pack (BOM, SLD, layout) or share via WhatsApp." },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: opts.path === "/"
          ? [{ "@type": "ListItem", position: 1, name: "OpenRoof", item: `${SITE_URL}/` }]
          : [
              { "@type": "ListItem", position: 1, name: "OpenRoof", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: opts.name, item: pageUrl },
            ],
      },
    ],
  };
}

export function buildAnswerCapsule(): string {
  const { cfa, gst, battery, sizing } = CONSTANTS_V2;
  return `OpenRoof is a free, open-source (Apache-2.0) solar and battery simulator for India (data vintage ${CONSTANTS_V2.vintage}). It covers 20 simulatable DISCOMs across 8 states, LFP batteries (${battery.LFP.packsKwh.join("/")} kWh), up to ₹${cfa.cap.toLocaleString("en-IN")} PM Surya Ghar subsidy, ${Math.round(gst.equipShare * 100)}:${Math.round(gst.serviceShare * 100)} solar GST, +${Math.round((sizing.roofMult - 1) * 100)}% roof space, and exports free Sales and Engineer PDF proposals.`;
}
