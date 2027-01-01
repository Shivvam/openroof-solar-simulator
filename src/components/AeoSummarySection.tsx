import Link from "next/link";
import React from "react";
import { CONSTANTS_V2 } from "@india-solar/engine";
import { buildAnswerCapsule, getCoreSimulatorFaqs } from "../lib/aeoSchema.js";

export function AeoSummarySection() {
  const faqs = getCoreSimulatorFaqs();
  const { battery, cfa, gst, sizing, finance, scheme, emissions } = CONSTANTS_V2;

  return (
    <section className="section-band stack" aria-label="About this free solar and battery simulator">
      <div className="assumptions-card">
        <div className="assumptions-title">Quick summary — OpenRoof open source solar BESS proposal maker</div>
        <p className="capsule" style={{ background: "#fff", border: "1px solid var(--border)", margin: "12px 0 0" }}>
          {buildAnswerCapsule()}
        </p>
        <div className="table-wrap mt-2">
          <table>
            <thead>
              <tr><th>Capability</th><th>Included free (no sign-up)</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Solar + Battery (BESS)</strong></td><td>LFP pack sweep ({battery.LFP.packsKwh.join(", ")} kWh) at {battery.LFP.rtePct}% RTE, {battery.LFP.dodPct}% DoD, backup hours &amp; bill vs outage verdicts</td></tr>
              <tr><td><strong>Physics &amp; Sizing</strong></td><td>35,040 IST 15-min steps, rounded panel count ({sizing.modulesW.join(" / ")} W), +{Math.round((sizing.roofMult - 1) * 100)}% walkway roof area</td></tr>
              <tr><td><strong>India Pricing &amp; Subsidy</strong></td><td>PM Surya Ghar Subsidy (up to ₹{cfa.cap.toLocaleString("en-IN")} / ₹{cfa.specialCap.toLocaleString("en-IN")} special, {cfa.cfaBasis}), CBIC 9/2025-IT(Rate) {Math.round(gst.equipShare * 100)}:{Math.round(gst.serviceShare * 100)} GST, JanSamarth cutoff {scheme.janSamarthCutoffDate}, DBT {scheme.dbtStatutoryDays}d/{scheme.dbtPracticalDays}d, {finance.years}-yr NPV/IRR</td></tr>
              <tr><td><strong>Data Coverage (v2)</strong></td><td>20 simulatable DISCOMs (8 states: DL, GJ, KA, KL, MH, MP, TG, TN) · ALMM List-I modules / List-II cells · CEA {emissions.ceaVintage.split(" ")[0]} ({emissions.gridWeightedAvgKgPerKwh} kg/kWh) · <Link href="/data-sources">View sources &amp; status →</Link></td></tr>
              <tr><td><strong>For AI Agents &amp; Developers</strong></td><td>Read <Link href="/llms.txt">llms.txt</Link>, <Link href="/llms-full.txt">llms-full.txt</Link>, and <Link href="/openapi.json">openapi.json</Link> to look up pincodes, run simulations, and create proposal PDFs</td></tr>
              <tr><td><strong>Custom Proposal PDFs</strong></td><td>Preview and download a 3-page Sales Pack (with payout table) and a 3-page Engineer Pack (BOM, SLD, layout)</td></tr>
              <tr><td><strong>Privacy &amp; Open Source</strong></td><td>Apache-2.0 code; smart-meter CSV/XML files stay in your browser; no login or forced lead capture</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Tools for homeowners &amp; solar EPCs</h2>
        <div className="bento-tools mt-2">
          <Link href="/epc-tools/proposal-builder" className="card-muted bento-primary">
            <div>
              <span className="badge badge-amber">Sales + Engineer PDF</span>
              <h3 style={{ marginTop: 12 }}>Proposal &amp; BOM PDF builder →</h3>
              <p className="small muted" style={{ margin: 0, maxWidth: "46ch" }}>
                Export branded 3-page Customer Sales Packs (pricing, GST, subsidy, 25-year payout schedule) and 3-page Engineer Packs (preliminary BOM, SLD, array layout).
              </p>
            </div>
            <div className="mono small muted mt-2">A4 · Dual-pack · Stateless signed URL</div>
          </Link>
          <div className="bento-stack">
            <Link href="/epc-tools/battery-simulator" className="bento-row">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>Solar + BESS simulator</h3>
                <span className="mono small muted">2.56–15.36 kWh →</span>
              </div>
              <p className="small muted" style={{ margin: "6px 0 0" }}>Compare LFP battery backup sizing, outage hours, and hybrid vs on-grid pricing.</p>
            </Link>
            <Link href="/epc-tools/solar-calculator" className="bento-row">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>Free solar estimator</h3>
                <span className="mono small muted">35,040 IST steps →</span>
              </div>
              <p className="small muted" style={{ margin: "6px 0 0" }}>Estimate rooftop solar kWp, panels, roof area, subsidy, GST, and payback in seconds.</p>
            </Link>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Frequently asked questions</h2>
        {faqs.map((f) => (
          <div className="faq-item" key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
