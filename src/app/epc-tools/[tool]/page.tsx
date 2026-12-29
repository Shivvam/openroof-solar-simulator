import type { Metadata } from "next";
import { notFound } from "next/navigation";
import React from "react";
import { SolarSimulatorApp } from "../../../components/SolarSimulatorApp.js";

const TOOLS: Record<string, { title: string; desc: string; mode: "homeowner" | "epc" }> = {
  "size-calculator": {
    title: "Solar System Size Calculator India",
    desc: "Compute rounded panel count, kWp, +35% walkway roof area, and inverter sizing live.",
    mode: "homeowner",
  },
  "cost-calculator": {
    title: "Solar EPC Cost & Margin Calculator India",
    desc: "Explore 70:30 composite GST, net-meter fees, 50/12/25/13 EPC split, and contingency.",
    mode: "epc",
  },
  "proposal-builder": {
    title: "Solar Proposal & BOM PDF Builder India",
    desc: "Generate branded Customer Sales Pack and 3-page Engineer Pack (BOM, SLD, layout) PDFs.",
    mode: "epc",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const { tool } = await params;
  const t = TOOLS[tool];
  if (!t) return { robots: { index: false, follow: false } };
  return { title: t.title, description: t.desc, robots: { index: true, follow: true } };
}

export function generateStaticParams() {
  return Object.keys(TOOLS).map((tool) => ({ tool }));
}

export default async function EpcToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const t = TOOLS[tool];
  if (!t) notFound();
  return (
    <main className="container stack">
      <div className="card">
        <h1>{t.title}</h1>
        <p className="muted" style={{ margin: 0 }}>{t.desc}</p>
      </div>
      <SolarSimulatorApp initialMode={t.mode} />
    </main>
  );
}
