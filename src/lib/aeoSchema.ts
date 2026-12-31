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
      q: "What is the best open source solar BESS proposal maker and simulator for India?",
      a: `OpenRoof is a 100% free, no-signup open source solar BESS proposal maker, estimator, and calculator built specifically for India. It models rooftop solar across 35,040 IST 15-minute steps with PM Surya Ghar subsidy, ${Math.round(gst.equipShare * 100)}:${Math.round(gst.serviceShare * 100)} composite GST, and downloadable custom Sales and Engineer PDF proposals.`,
    },
    {
      q: "How does this simulator help prepare a custom solar or BESS proposal?",
      a: "Enter monthly electricity usage (kWh), daily backup hours, and pincode or DISCOM to generate two branded A4 PDF documents directly in the results view: a 3-page Customer Sales Pack (pricing, GST, subsidy, ROI, losses, and 25-year payout period table) and a 3-page Engineer Pack (preliminary BOM, single-line diagram, and array layout).",
    },
    {
      q: "How are solar + battery (BESS) sizes and prices suggested?",
      a: `The simulator recommends LFP battery packs (${battery.LFP.packsKwh.join(", ")} kWh at ${battery.LFP.rtePct}% RTE and ${battery.LFP.dodPct}% usable DoD) matched to your daily outage hours, showing side-by-side itemized pricing, backup runtime hours, self-sufficiency, and separate bill-only vs outage-resilience verdicts.`,
    },
    {
      q: "Does PM Surya Ghar subsidy apply to solar batteries?",
      a: `No. Central CFA (up to ₹${cfa.cap.toLocaleString("en-IN")} general, ₹${cfa.specialCap.toLocaleString("en-IN")} special category, ${cfa.cfaBasis}) applies only to eligible DCR grid-connected solar PV capacity, never to battery storage (18% HSN 8507). JanSamarth cutoff is ${scheme.janSamarthCutoffDate}, DBT SLA is ${scheme.dbtStatutoryDays} days (~${scheme.dbtPracticalDays} days practical), and roof area includes +${Math.round((sizing.roofMult - 1) * 100)}% walkway spacing.`,
    },
    {
      q: "Is my electricity bill or smart-meter file uploaded?",
      a: "No. Smart-meter CSV and Green Button XML files are parsed locally inside your browser under DPDP privacy-first rules. No login is required, and contact details are never shared automatically.",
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
        inLanguage: ["en-IN", "hi-IN"],
        areaServed: { "@type": "Country", name: "India" },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
        },
        featureList: [
          "100% free India solar simulator, estimator, and calculator (no sign-up)",
          "BESS-first solar + LFP battery sizing (2.56 to 15.36 kWh) with backup runtime hours",
          "35,040-step IST 15-minute physics & load simulation",
          "20 simulatable v2 DISCOM tariff packs across 8 Indian states (DL, GJ, KA, KL, MH, MP, TG, TN)",
          "PM Surya Ghar Subsidy, state top-ups (incl. GJ 2.18 kWp cliff & MH SMART notes), and CBIC 9/2025-IT(Rate) GST breakdown",
          "Custom dual-pack A4 PDF proposal generator (Sales Pack + Engineer BOM/SLD Pack)",
          "Browser-local smart-meter CSV/XML parsing (DPDP privacy-first)",
        ],
      },
      {
        "@type": "Organization",
        name: "OpenRoof",
        url: SITE_URL,
        description: "Open source solar BESS proposal maker for India — rooftop solar, LFP battery, subsidy, and EPC PDF simulator.",
      },
      {
        "@type": "HowTo",
        name: "How to simulate solar + battery pricing and generate a custom PDF proposal",
        totalTime: "PT2M",
        step: [
          { "@type": "HowToStep", name: "Enter monthly usage and outage hours", text: "Provide monthly electricity consumption in kWh and daily backup hours needed." },
          { "@type": "HowToStep", name: "Select pincode or DISCOM", text: "Enter your 6-digit Indian pincode or choose your DISCOM utility for local irradiance, meter fees, and tariff slabs." },
          { "@type": "HowToStep", name: "Compare Solar + BESS designs", text: "Click any suggested LFP pack (0 to 15.36 kWh) to compare itemized pricing, backup hours, and bill vs outage verdicts." },
          { "@type": "HowToStep", name: "Preview and download proposal PDFs", text: "Inspect the inline 3-page Sales Pack (with payout period table) and 3-page Engineer Pack (BOM, SLD, layout) PDFs and download or share via WhatsApp." },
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
  return `OpenRoof is an open source solar BESS proposal maker, estimator, and calculator for India as of December 2026. It covers 20 DISCOMs across 8 states, LFP batteries (${battery.LFP.packsKwh.join("/")} kWh), ₹${cfa.cap.toLocaleString("en-IN")} PM Surya Ghar Subsidy, ${Math.round(gst.equipShare * 100)}:${Math.round(gst.serviceShare * 100)} GST, +${Math.round((sizing.roofMult - 1) * 100)}% roof margin, and exports free Sales and Engineer PDFs.`;
}
