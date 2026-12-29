import type { Metadata } from "next";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function HybridInverterPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  return (
    <main className="container"><div className="card">
      <span className="badge badge-amber">noindex — pending verified dealer &amp; MPPT catalog</span>
      <h1>Hybrid Solar Inverter Guide in {city}</h1>
      <p className="muted">Compare on-grid anti-islanding shutdown vs hybrid LFP backup under local outage schedules.</p>
      <Link href="/" className="btn btn-primary mt-1">Run Hybrid Simulation</Link>
    </div></main>
  );
}
