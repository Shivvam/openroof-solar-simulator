import type { Metadata } from "next";
import React from "react";
import { CityPriceExplorer } from "../../components/CityPriceExplorer.js";
import { JsonLd } from "../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const PAGE_TITLE = "Solar Panel Prices by City & Pincode";
const PAGE_DESC =
  "Look up dynamic 2–10 kW rooftop solar prices, GST, PM Surya Ghar subsidy, and local DISCOM rules for any covered Indian pincode or city.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/solar-panel",
});

export default function CityPricesHubPage() {
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: "/solar-panel", name: PAGE_TITLE, description: PAGE_DESC, pageType: "CollectionPage" })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Solar panel prices by city &amp; pincode</h1>
          <span className="page-pill">Dynamic · 20 DISCOM anchors + pincode lookup</span>
        </div>
        <p className="page-lead">
          Enter any 6-digit Indian pincode or choose a city/DISCOM to compute live 2, 3, 5, and 10 kW pricing, PM Surya Ghar subsidy, and payback — no static default city.
        </p>
      </header>
      <CityPriceExplorer />
    </main>
  );
}
