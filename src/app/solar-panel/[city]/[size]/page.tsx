import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { JsonLd } from "../../../../components/JsonLd.js";
import { findCityBySlug, lookupDiscom } from "../../../../lib/fixtures.js";
import { SITE_URL, buildAllSeoEntities, robotsFromGate } from "../../../../lib/seoData.js";
import { buildPageMetadata } from "../../../../lib/seoMeta.js";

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
  return buildPageMetadata({
    title: ent.title,
    description: `Compare on-grid, hybrid, and off-grid ${kwp} kW solar panel prices, GST, meter fees, and subsidy in ${pin.city}, ${pin.state}.`,
    path: `/solar-panel/${city}/${size}`,
    robots: robotsFromGate(ent),
  });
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
      { "@type": "SoftwareApplication", name: `OpenRoof ${pin.city} ${kwp} kW`, applicationCategory: "UtilitiesApplication" },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: pin.city, item: `${SITE_URL}/solar-panel/${city}` },
          { "@type": "ListItem", position: 3, name: `${kwp} kW Price`, item: `${SITE_URL}/solar-panel/${city}/${size}` },
        ],
      },
    ],
  };

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>{kwp} kW solar panel price in {pin.city}</h1>
          <span className="page-pill">₹ INR · Fixture preview</span>
        </div>
        <p className="page-lead">
          Uses {on.layout.panels} × {on.layout.panelW} W panels across {on.layout.roofSqm.toFixed(1)} m².
          Gross price is roughly ₹{on.money.invoice.gross.toLocaleString("en-IN")} incl. GST and reaches ₹{on.money.capex.net.toLocaleString("en-IN")} net after ₹{(on.money.capex.cfa + on.money.capex.topup).toLocaleString("en-IN")} subsidy ({pack.tariffRef}).
        </p>
      </header>

      <div className="stack">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>On-grid vs hybrid vs off-grid ({kwp} kW)</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Topology</th><th className="num">Pre-GST</th><th className="num">GST</th><th className="num">Meter fee</th><th className="num">Subsidy</th><th className="num">Net payable</th></tr></thead>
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
        </div>

        <div className="assumptions-card">
          <div className="assumptions-title">What this assumes</div>
          <ul>
            <li>Source: {on.meta.tariffRef} (vintage {on.meta.vintage}, confidence: {on.meta.confidence}).</li>
            <li>{on.bom.disclaimer}</li>
          </ul>
        </div>

        <div className="row-wrap">
          <Link href={`/?pincode=${encodeURIComponent(pin.pincode)}&discom=${encodeURIComponent(pack.id)}&kwp=${kwp}`} className="btn btn-primary btn-arrow">Open interactive simulator <span aria-hidden="true">→</span></Link>
          <Link href={`/solar-panel/${city}`} className="btn">All {pin.city} sizes</Link>
          <Link href="/solar-panel" className="btn">Change city / pincode</Link>
        </div>
      </div>
    </main>
  );
}
