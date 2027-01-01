import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { JsonLd } from "../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const PAGE_TITLE = "For Solar Battery & BESS Suppliers";
const PAGE_DESC =
  "Compare LFP vs lead-acid battery payback, peak-tariff savings, and power-cut backup across Indian cities with clear bill-only vs backup verdicts.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/for-battery-suppliers",
});

export default function ForBatterySuppliersPage() {
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: "/for-battery-suppliers", name: PAGE_TITLE, description: PAGE_DESC })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>For battery suppliers</h1>
          <span className="page-pill">LFP · Lead-Acid</span>
        </div>
        <p className="page-lead">
          Compare LFP and lead-acid battery payback, peak-tariff savings, and backup hours across Indian cities. Each option shows separate verdicts for bill savings and power-cut backup.
        </p>
      </header>
      <div className="row-wrap">
        <Link href="/battery-supplier/bhopal" className="btn btn-primary btn-arrow">View Bhopal battery analysis <span aria-hidden="true">→</span></Link>
        <Link href="/" className="btn">Run simulator</Link>
      </div>
    </main>
  );
}
