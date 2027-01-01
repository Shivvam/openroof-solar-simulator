import type { Metadata } from "next";
import React from "react";
import { DiscomFinder } from "../../components/DiscomFinder.js";
import { JsonLd } from "../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const PAGE_TITLE = "DISCOM Net Metering & Tariff Rules India";
const PAGE_DESC =
  "Look up net metering, billing slabs, fixed charges, export rates, and meter fees by 6-digit pincode, city, state, or DISCOM.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/discom",
});

export default function DiscomDirectoryPage() {
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: "/discom", name: PAGE_TITLE, description: PAGE_DESC, pageType: "CollectionPage" })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>DISCOM net metering &amp; tariffs</h1>
          <span className="page-pill">21 DISCOM packs · 8 states</span>
        </div>
        <p className="page-lead">
          Enter a 6-digit Indian pincode or filter by city, state, or electricity board to inspect tariff slabs, fixed charges, and net-metering rules.
        </p>
      </header>
      <DiscomFinder />
    </main>
  );
}
