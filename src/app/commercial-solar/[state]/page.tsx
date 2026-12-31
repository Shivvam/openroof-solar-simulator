import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { JsonLd } from "../../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  return buildPageMetadata({
    title: `Commercial Solar EPC in ${state}`,
    description: `Compare CAPEX (40% Accelerated Depreciation & GST ITC) vs OPEX/PPA solar contracts for commercial LT and industrial HT loads in ${state}.`,
    path: `/commercial-solar/${state}`,
    robots: { index: false, follow: true },
  });
}

export default async function CommercialSolarPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const desc = `Compare CAPEX (40% Accelerated Depreciation & GST ITC) vs OPEX/PPA solar contracts for commercial LT and industrial HT loads in ${state}.`;
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: `/commercial-solar/${state}`, name: `Commercial Solar EPC in ${state}`, description: desc })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Commercial solar EPC in {state}</h1>
          <span className="page-pill">noindex · Pending C&amp;I dataset</span>
        </div>
        <p className="page-lead">
          Compare CAPEX (40% Accelerated Depreciation &amp; GST ITC) vs OPEX/PPA solar contracts for commercial LT and industrial HT loads.
        </p>
      </header>
      <Link href="/epc-tools/cost-calculator" className="btn btn-primary btn-arrow">Open EPC cost simulator <span aria-hidden="true">→</span></Link>
    </main>
  );
}
