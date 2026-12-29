import type { Metadata } from "next";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function CommercialSolarPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  return (
    <main className="container"><div className="card">
      <span className="badge badge-amber">noindex — pending C&amp;I tariff &amp; ToD dataset</span>
      <h1>Commercial Solar EPC in {state}</h1>
      <p className="muted">Compare CAPEX (40% Accelerated Depreciation &amp; GST ITC) vs OPEX/PPA solar contracts for commercial LT and industrial HT loads.</p>
      <Link href="/epc-tools/cost-calculator" className="btn btn-primary mt-1">Open EPC Cost Calculator</Link>
    </div></main>
  );
}
