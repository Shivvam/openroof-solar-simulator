import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { InputSchema, runRichSimulation } from "@india-solar/engine";
import { JsonLd } from "../../../components/JsonLd.js";
import { findCityBySlug, lookupDiscom } from "../../../lib/fixtures.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) return { robots: { index: false, follow: false } };
  return buildPageMetadata({
    title: `Battery Supplier & LFP Backup in ${pin.city}`,
    description: `Compare bill-only payback versus outage resilience across LFP battery pack sizes paired with hybrid solar in ${pin.city}, ${pin.state}.`,
    path: `/battery-supplier/${city}`,
    robots: { index: false, follow: true },
  });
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
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: `/battery-supplier/${city}`,
        name: `Battery backup & suppliers in ${pin.city}`,
        description: `Compare LFP battery pack sizes, backup hours, and bill vs resilience verdicts in ${pin.city}.`,
        breadcrumbs: [{ name: "Home", path: "/" }, { name: "Battery Suppliers", path: "/for-battery-suppliers" }, { name: pin.city, path: `/battery-supplier/${city}` }],
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Battery backup in {pin.city}</h1>
          <span className="page-pill">LFP sweep · Fixture preview</span>
        </div>
        <p className="page-lead">
          Compare bill-only payback versus outage resilience across LFP battery pack sizes paired with a 3 kW hybrid solar array in {pin.city}.
        </p>
      </header>

      <div className="stack">
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Pack (kWh)</th><th className="num">Add cost</th><th className="num">Annual save</th><th className="num">Self-suff %</th><th>Bill verdict</th><th>Resilience</th></tr></thead>
              <tbody>
                {sim.batterySweep.map((r) => (
                  <tr key={r.kwh}>
                    <td>{r.kwh === 0 ? "0 (On-Grid)" : `${r.kwh} kWh LFP`}</td>
                    <td className="num">₹{r.addInr.toLocaleString("en-IN")}</td>
                    <td className="num">₹{r.annualSaving.toLocaleString("en-IN")}</td>
                    <td className="num">{r.selfSufficiencyPct}%</td>
                    <td><span className={`badge ${r.verdictBill === "YES" ? "badge-green" : r.verdictBill === "NO" ? "badge-red" : "badge-amber"}`}>{r.verdictBill}</span></td>
                    <td><span className={`badge ${r.verdictResilience === "YES" ? "badge-green" : r.verdictResilience === "NO" ? "badge-red" : "badge-amber"}`}>{r.verdictResilience}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="assumptions-card">
          <div className="assumptions-title">Data status</div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            Verified local battery dealers are not yet populated in this offline build (minimum 3 GST-verified suppliers required for indexing).
          </p>
        </div>
        <div>
          <Link href="/" className="btn btn-primary btn-arrow">Simulate outage value <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </main>
  );
}
