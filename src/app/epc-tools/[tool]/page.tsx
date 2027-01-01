import type { Metadata } from "next";
import { notFound } from "next/navigation";
import React from "react";
import { AeoSummarySection } from "../../../components/AeoSummarySection.js";
import { JsonLd } from "../../../components/JsonLd.js";
import { SolarSimulatorApp } from "../../../components/SolarSimulatorApp.js";
import { buildSimulatorJsonLd } from "../../../lib/aeoSchema.js";
import { buildPageMetadata } from "../../../lib/seoMeta.js";

const TOOLS: Record<string, { title: string; seoTitle: string; badge: string; desc: string; mode: "homeowner" | "epc" }> = {
  "battery-simulator": {
    title: "Solar + BESS battery simulator",
    seoTitle: "Free Solar + Battery (BESS) Simulator & Estimator India",
    badge: "Free · LFP Backup",
    desc: "Size solar panels and LFP battery backup together. See backup hours, itemized prices, bill vs backup verdicts, and download free PDF proposals.",
    mode: "homeowner",
  },
  "solar-calculator": {
    title: "Free solar estimator & simulator",
    seoTitle: "Free Solar Estimator, Simulator & Calculator India",
    badge: "No Sign-Up · Free PDF",
    desc: "Free rooftop solar calculator for India with PM Surya Ghar subsidy, 70:30 solar GST, battery backup options, and downloadable PDF proposals.",
    mode: "homeowner",
  },
  "size-calculator": {
    title: "Solar + BESS size simulator",
    seoTitle: "Solar System Size Calculator India",
    badge: "₹ INR · Live",
    desc: "Calculate panel count (rounded up), LFP battery size, roof space (+35% for walkways), and inverter kVA as you adjust your monthly usage.",
    mode: "homeowner",
  },
  "cost-calculator": {
    title: "EPC cost & margin simulator",
    seoTitle: "Solar Cost, GST & EPC Margin Calculator India",
    badge: "50 / 12 / 25 / 13",
    desc: "Break down 70:30 solar GST, net-meter fees, equipment costs, and installer margin with live solar and battery sizing.",
    mode: "epc",
  },
  "proposal-builder": {
    title: "Proposal & BOM PDF builder",
    seoTitle: "Free Solar Proposal, BOM & SLD PDF Builder India",
    badge: "Sales + Engineer",
    desc: "Create free 3-page Customer Sales Packs (with 25-year payout table) and 3-page Engineer Packs (BOM, single-line diagram, roof layout) directly in your browser.",
    mode: "epc",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const { tool } = await params;
  const t = TOOLS[tool];
  if (!t) return { robots: { index: false, follow: false } };
  return buildPageMetadata({
    title: t.seoTitle,
    description: t.desc,
    path: `/epc-tools/${tool}`,
    robots: { index: true, follow: true },
  });
}

export function generateStaticParams() {
  return Object.keys(TOOLS).map((tool) => ({ tool }));
}

export default async function EpcToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const t = TOOLS[tool];
  if (!t) notFound();
  const jsonLd = buildSimulatorJsonLd({ path: `/epc-tools/${tool}`, name: t.seoTitle, description: t.desc });
  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>{t.title}</h1>
          <span className="page-pill">{t.badge}</span>
        </div>
        <p className="page-lead">{t.desc}</p>
      </header>
      <SolarSimulatorApp initialMode={t.mode} />
      <AeoSummarySection />
    </main>
  );
}
