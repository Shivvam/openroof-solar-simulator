import React from "react";
import Link from "next/link";
import { SolarSimulatorApp } from "../components/SolarSimulatorApp.js";

export default function HomePage() {
  return (
    <main className="container stack">
      <section className="card" style={{ background: "linear-gradient(135deg, #fffbeb 0%, #ffffff 70%)" }}>
        <div className="row-between">
          <div>
            <h1>India Solar Sim</h1>
            <p className="muted" style={{ margin: "4px 0 0", maxWidth: 680 }}>
              Model rooftop solar, LFP vs lead-acid battery backup, PM Surya Ghar CFA &amp; state top-ups,
              70:30 composite GST, net-meter fees, and 25-year ROI — with instant Sales &amp; Engineer PDF proposals.
            </p>
          </div>
          <div className="row-wrap">
            <span className="badge badge-amber">35,040 steps • IST</span>
            <span className="badge badge-blue">DPDP Local-First</span>
          </div>
        </div>
      </section>

      <SolarSimulatorApp />

      <section className="grid-3">
        <Link href="/solar-subsidy/madhya-pradesh" className="card">
          <h3 style={{ marginTop: 0 }}>State Subsidy Guides</h3>
          <p className="small muted">PM Surya Ghar CFA tiers, special-category uplift, state top-ups, and DISCOM lists.</p>
        </Link>
        <Link href="/solar-panel/bhopal/3kw-price" className="card">
          <h3 style={{ marginTop: 0 }}>City Price Matrix</h3>
          <p className="small muted">2–10 kW gross/net estimates, GST split, meter fees, and fixture Answer Capsules.</p>
        </Link>
        <Link href="/epc-tools/proposal-builder" className="card">
          <h3 style={{ marginTop: 0 }}>Free EPC Tools</h3>
          <p className="small muted">Array sizer, 50/12/25/13 margin calculator, preliminary BOM, and SLD PDF packs.</p>
        </Link>
      </section>
    </main>
  );
}
