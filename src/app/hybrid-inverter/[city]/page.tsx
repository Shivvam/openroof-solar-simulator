import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { JsonLd } from "../../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  return buildPageMetadata({
    title: `Hybrid Solar Inverter Guide in ${city}`,
    description: `Compare on-grid anti-islanding shutdown versus hybrid LFP battery backup under local outage schedules in ${city}.`,
    path: `/hybrid-inverter/${city}`,
    robots: { index: false, follow: true },
  });
}

export default async function HybridInverterPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const desc = `Compare on-grid anti-islanding shutdown versus hybrid LFP battery backup under local outage schedules in ${city}.`;
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: `/hybrid-inverter/${city}`, name: `Hybrid Solar Inverter Guide in ${city}`, description: desc })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Hybrid solar inverter guide in {city}</h1>
          <span className="page-pill">noindex · Pending catalog</span>
        </div>
        <p className="page-lead">
          Compare on-grid anti-islanding shutdown versus hybrid LFP backup under local outage schedules.
        </p>
      </header>
      <Link href="/" className="btn btn-primary btn-arrow">Run hybrid simulation <span aria-hidden="true">→</span></Link>
    </main>
  );
}
