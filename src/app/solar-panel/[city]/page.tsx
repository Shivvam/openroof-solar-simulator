import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { JsonLd } from "../../../components/JsonLd.js";
import { findCityBySlug, lookupDiscom } from "../../../lib/fixtures.js";
import { buildAllSeoEntities, robotsFromGate } from "../../../lib/seoData.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

const SIZES = [2, 3, 5, 10] as const;

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) return { robots: { index: false, follow: false } };
  const ent = buildAllSeoEntities().find((e) => e.path === `/solar-panel/${city.toLowerCase()}`) ?? {
    path: `/solar-panel/${city}`,
    routeType: "city" as const,
    title: `Solar Panel in ${pin.city}`,
    h1: `Solar Panel in ${pin.city}`,
    clickDepth: 2,
    verifiedTariff: false,
    localWords: 120,
    vendorCount: 0,
  };
  return buildPageMetadata({
    title: ent.title,
    description: `Indicative 2–10 kW rooftop solar prices, GST, PM Surya Ghar subsidy, and local DISCOM net-metering rules in ${pin.city}, ${pin.state}.`,
    path: `/solar-panel/${city}`,
    robots: robotsFromGate(ent),
  });
}

export default async function CitySolarPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) notFound();
  const pack = lookupDiscom(pin.defaultDiscom)!;

  const rows = SIZES.map((kwp) => ({
    kwp,
    out: buildIndiaProposal({
      input: InputSchema.parse({
        asOf: "2027-01-15",
        location: { pincode: pin.pincode, state: pin.state, city: pin.city, discomId: pack.id },
        solar: { sizing: "KWP", kwp, panelW: 550, topology: "ON_GRID", dcr: true },
      }),
      pack,
      pincode: pin,
    }),
  }));
  const r3 = rows[1].out;

  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: `/solar-panel/${city}`,
        name: `Solar panel prices in ${pin.city}`,
        description: `Indicative 2–10 kW rooftop solar prices, GST, PM Surya Ghar subsidy, and ${pack.id} net-metering rules in ${pin.city}.`,
        breadcrumbs: [{ name: "Home", path: "/" }, { name: "City Prices", path: "/solar-panel" }, { name: pin.city, path: `/solar-panel/${city}` }],
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Solar panel in {pin.city}</h1>
          <span className="page-pill">{pack.id} · Fixture preview</span>
        </div>
        <p className="page-lead">
          A 3 kW on-grid rooftop system in {pin.city} generates roughly {r3.generation.yearKwh.toLocaleString("en-IN")} kWh/yr
          with indicative net cost of ₹{r3.money.capex.net.toLocaleString("en-IN")} after ₹{(r3.money.capex.cfa + r3.money.capex.topup).toLocaleString("en-IN")} subsidy ({pack.tariffRef}).
        </p>
      </header>

      <div className="stack">
        <div className="row-wrap">
          <Link href="/solar-panel" className="btn btn-sm">← Change city or pincode</Link>
          <Link href={`/discom/${pack.id}/net-metering`} className="btn btn-sm">{pack.id} Net Metering</Link>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Price &amp; subsidy matrix (2–10 kW)</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Size</th><th className="num">Roof</th><th className="num">Gen/yr</th><th className="num">Gross (incl. GST)</th><th className="num">Subsidy</th><th className="num">Net cost</th><th>Detail</th></tr></thead>
              <tbody>
                {rows.map(({ kwp, out }) => (
                  <tr key={kwp}>
                    <td><strong>{kwp} kW</strong></td>
                    <td className="num">{out.layout.roofSqft.toFixed(0)} sqft</td>
                    <td className="num">{out.generation.yearKwh.toLocaleString("en-IN")} kWh</td>
                    <td className="num">₹{out.money.invoice.gross.toLocaleString("en-IN")}</td>
                    <td className="num">₹{(out.money.capex.cfa + out.money.capex.topup).toLocaleString("en-IN")}</td>
                    <td className="num"><strong>₹{out.money.capex.net.toLocaleString("en-IN")}</strong></td>
                    <td><Link href={`/solar-panel/${city}/${kwp}kw-price`}>View →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="assumptions-card">
          <div className="assumptions-title">Local DISCOM rules &amp; data status ({pack.id})</div>
          <ul>
            <li>1-Phase meter fee: ₹{pack.metering.meterFee.p1.toLocaleString("en-IN")} · 3-Phase: ₹{pack.metering.meterFee.p3.toLocaleString("en-IN")}</li>
            <li>Deemed feasibility limit: {pack.metering.deemedKw} kW · Mechanism: {pack.metering.domestic} ({pack.metering.settlement})</li>
            <li>Verified vendors: zero Tier-1 MNRE-empanelled vendors loaded for {pin.city} in this offline build (minimum 3 required before indexing).</li>
          </ul>
        </div>

        <div className="row-wrap">
          <Link href={`/?pincode=${encodeURIComponent(pin.pincode)}&discom=${encodeURIComponent(pack.id)}`} className="btn btn-primary btn-arrow">Customize {pin.city} calculation <span aria-hidden="true">→</span></Link>
          <Link href={`/battery-supplier/${city}`} className="btn">Battery backup check</Link>
        </div>
      </div>
    </main>
  );
}
