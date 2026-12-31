import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { JsonLd } from "../../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  return buildPageMetadata({
    title: `Housing Society (RWA) Solar in ${city}`,
    description: `PM Surya Ghar RWA subsidy (₹18,000/kW up to 500 kW; special states ₹19,800/kW) and rooftop solar sizing for housing societies in ${city}.`,
    path: `/housing-society/${city}`,
    robots: { index: false, follow: true },
  });
}

export default async function HousingSocietyPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const desc = `PM Surya Ghar RWA subsidy and rooftop solar sizing for housing societies in ${city}.`;
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: `/housing-society/${city}`, name: `Housing Society Solar in ${city}`, description: desc })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Housing society solar in {city}</h1>
          <span className="page-pill">RWA · noindex</span>
        </div>
        <p className="page-lead">
          PM Surya Ghar RWA CFA covers ₹18,000/kW (up to 3 kW/home, max 500 kW; special states ₹19,800/kW) when no individual plants hold subsidy.
        </p>
      </header>
      <Link href="/" className="btn btn-primary btn-arrow">Open simulator <span aria-hidden="true">→</span></Link>
    </main>
  );
}
