import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { findCityBySlug, lookupDiscom } from "../../../../lib/fixtures.js";
import { buildAllSeoEntities, robotsFromGate } from "../../../../lib/seoData.js";

const VALID_SIZES = new Set(["2kw-price", "3kw-price", "5kw-price", "10kw-price"]);

export async function generateMetadata({ params }: { params: Promise<{ city: string; size: string }> }): Promise<Metadata> {
  const { city, size } = await params;
  const pin = findCityBySlug(city);
  if (!pin || !VALID_SIZES.has(size)) return { robots: { index: false, follow: false } };
  const kwp = Number(size.replace("kw-price", ""));
  const ent = buildAllSeoEntities().find((e) => e.path === `/solar-panel/${city}/${size}`) ?? {
    path: `/solar-panel/${city}/${size}`,
    routeType: "city_size" as const,
    title: `${kwp} kW Solar Panel Price in ${pin.city}`,
    h1: `${kwp} kW Solar Panel Price in ${pin.city}`,
    clickDepth: 2,
    verifiedTariff: false,
    localWords: 120,
  };
  return { title: ent.title, robots: robotsFromGate(ent) };
}

export default async function CitySizePage({ params }: { params: Promise<{ city: string; size: string }> }) {
  const { city, size } = await params;
  const pin = findCityBySlug(city);
  if (!pin || !VALID_SIZES.has(size)) notFound();
  const kwp = Number(size.replace("kw-price", ""));
  const pack = lookupDiscom(pin.defaultDiscom)!;

  const topologies = (["ON_GRID", "HYBRID", "OFF_GRID"] as const).map((topology) => ({
    topology,
    out: buildIndiaProposal({
      input: InputSchema.parse({
        asOf: "2027-01-15",
        location: { pincode: pin.pincode, state: pin.state, city: pin.city, discomId: pack.id },
        solar: { sizing: "KWP", kwp, panelW: 550, topology, dcr: true },
        battery: { chemistry: "LFP", kwh: topology === "ON_GRID" ? 0 : 5.12 },
      }),
      pack,
      pincode: pin,
    }),
  }));
  const on = topologies[0].out;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", name: `India Solar Sim ${pin.city} ${kwp} kW`, applicationCategory: "UtilitiesApplication" },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://indiasolarsim.in/" },
          { "@type": "ListItem", position: 2, name: pin.city, item: `https://indiasolarsim.in/solar-panel/${city}` },
          { "@type": "ListItem", position: 3, name: `${kwp} kW Price`, item: `https://indiasolarsim.in/solar-panel/${city}/${size}` },
        ],
      },
    ],
  };

  return (
    <main className="container stack">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="card">
        <span className="badge badge-amber">FIXTURE PREVIEW — noindex until Tier-1 tariff verified</span>
        <h1>{kwp} kW Solar Panel Price in {pin.city}</h1>
        <p className="capsule">
          A {kwp} kW on-grid solar rooftop system in {pin.city} uses {on.layout.panels} × {on.layout.panelW} W panels across{" "}
          {on.layout.roofSqm.toFixed(1)} m², costs roughly ₹{on.money.invoice.gross.toLocaleString("en-IN")} including GST, and reaches{" "}
          ₹{on.money.capex.net.toLocaleString("en-IN")} net after ₹{(on.money.capex.cfa + on.money.capex.topup).toLocaleString("en-IN")} subsidy as of December 2026 ({pack.tariffRef}).
        </p>

        <h2>On-Grid vs Hybrid vs Off-Grid ({kwp} kW)</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Topology</th><th className="num">Pre-GST</th><th className="num">GST</th><th className="num">Meter Fee</th><th className="num">Subsidy</th><th className="num">Net Payable</th></tr></thead>
            <tbody>
              {topologies.map(({ topology, out }) => (
                <tr key={topology}>
                  <td><strong>{topology}</strong></td>
                  <td className="num">₹{out.money.invoice.preGst.toLocaleString("en-IN")}</td>
                  <td className="num">₹{out.money.invoice.gst.toLocaleString("en-IN")}</td>
                  <td className="num">₹{out.money.invoice.meterFee.toLocaleString("en-IN")}</td>
                  <td className="num">₹{(out.money.capex.cfa + out.money.capex.topup).toLocaleString("en-IN")}</td>
                  <td className="num"><strong>₹{out.money.capex.net.toLocaleString("en-IN")}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted mt-1">Source: {on.meta.tariffRef} (vintage {on.meta.vintage}, confidence: {on.meta.confidence}). {on.bom.disclaimer}</p>
        <div className="row-wrap mt-2">
          <Link href="/" className="btn btn-primary">Open Interactive Simulator</Link>
          <Link href={`/solar-panel/${city}`} className="btn">All {pin.city} Sizes</Link>
        </div>
      </div>
    </main>
  );
}
