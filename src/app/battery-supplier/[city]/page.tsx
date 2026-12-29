import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { InputSchema, runRichSimulation } from "@india-solar/engine";
import { findCityBySlug, lookupDiscom } from "../../../lib/fixtures.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) return { robots: { index: false, follow: false } };
  return { title: `Battery Supplier in ${pin.city} (Fixture Preview)`, robots: { index: false, follow: true } };
}

export default async function BatterySupplierCityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) notFound();
  const pack = lookupDiscom(pin.defaultDiscom)!;
  const sim = runRichSimulation({
    input: InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: pin.pincode, state: pin.state, city: pin.city, discomId: pack.id },
      solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "HYBRID", dcr: true },
      battery: { chemistry: "LFP", kwh: 5.12, sweep: true },
    }),
    pack,
    pincode: pin,
  });

  return (
    <main className="container stack">
      <div className="card">
        <span className="badge badge-amber">FIXTURE PREVIEW — noindex until ≥3 GST-verified suppliers</span>
        <h1>Battery Supplier &amp; Hybrid Backup in {pin.city}</h1>
        <p className="capsule">
          In {pin.city}, adding a 5.12 kWh LFP battery to a 3 kW hybrid solar plant adds roughly ₹95,000 before GST as of December 2026.
          Bill-only payback depends on local outage hours and ToD tariffs; compare bill vs resilience verdicts below.
        </p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Pack (kWh)</th><th className="num">Add Cost</th><th className="num">Annual Save</th><th className="num">Self-Suff %</th><th>Bill Verdict</th><th>Resilience</th></tr></thead>
            <tbody>
              {sim.batterySweep.map((r) => (
                <tr key={r.kwh}>
                  <td>{r.kwh === 0 ? "0 (On-Grid)" : `${r.kwh} kWh LFP`}</td>
                  <td className="num">₹{r.addInr.toLocaleString("en-IN")}</td>
                  <td className="num">₹{r.annualSaving.toLocaleString("en-IN")}</td>
                  <td className="num">{r.selfSufficiencyPct}%</td>
                  <td>{r.verdictBill}</td>
                  <td>{r.verdictResilience}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="alert mt-2"><strong>BLOCKED data:</strong> Verified local battery dealers not yet populated (≥3 required for indexing).</div>
        <div className="row-wrap mt-2"><Link href="/" className="btn btn-primary">Simulate Outage Value</Link></div>
      </div>
    </main>
  );
}
