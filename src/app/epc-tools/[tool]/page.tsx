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
    badge: "100% Free · LFP BESS",
    desc: "Size solar panels and LFP battery storage together with live outage backup hours, itemized pricing, bill vs resilience verdicts, and instant PDF proposals.",
    mode: "homeowner",
  },
  "solar-calculator": {
    title: "Free solar estimator & simulator",
    seoTitle: "100% Free Solar Estimator, Simulator & Calculator India",
    badge: "No Sign-Up · Free PDF",
    desc: "100% free India rooftop solar simulator, estimator, and calculator covering PM Surya Ghar subsidy, 70:30 composite GST, BESS backup, and custom proposal PDFs.",
    mode: "homeowner",
  },
  "size-calculator": {
    title: "Solar + BESS size simulator",
    seoTitle: "Solar System Size Simulator & Estimator India",
    badge: "₹ INR · Live",
    desc: "Compute rounded panel count, LFP battery sizing, +35% walkway roof area, and inverter rating as you adjust usage.",
    mode: "homeowner",
  },
  "cost-calculator": {
    title: "EPC cost & margin simulator",
    seoTitle: "Solar Cost, GST & EPC Margin Simulator India",
    badge: "50 / 12 / 25 / 13",
    desc: "Explore 70:30 composite GST, net-meter fees, EPC split, and contingency with live solar + BESS sizing.",
    mode: "epc",
  },
  "proposal-builder": {
    title: "Proposal & BOM PDF builder",
    seoTitle: "Free Custom Solar Proposal, BOM & SLD PDF Builder India",
    badge: "Sales + Engineer",
    desc: "Generate free branded Customer Sales Pack (3-page incl. payout table) and Engineer Pack (3-page BOM, SLD, layout) A4 PDFs with inline preview.",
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
