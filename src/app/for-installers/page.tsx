import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { JsonLd } from "../../components/JsonLd.js";
import { buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const PAGE_TITLE = "For Solar Installers & EPCs";
const PAGE_DESC =
  "Free white-label PDF proposal builder and auto-resizing solar + battery simulator widget for Indian solar installers.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/for-installers",
});

export default function ForInstallersPage() {
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({ path: "/for-installers", name: PAGE_TITLE, description: PAGE_DESC })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>For solar installers</h1>
          <span className="page-pill">EPC Pro · DPDP</span>
        </div>
        <p className="page-lead">
          Homeowners always see results first with no forced sign-up. Contact details stay private and are shared only with the
          installer a homeowner picks. City partner matching turns on only when at least 3 verified PM Surya Ghar installers are listed.
        </p>
      </header>
      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Dual-pack proposal builder</h3>
          <p className="small muted">Generate white-label Customer Sales Pack and 3-page Engineer Pack (BOM, SLD, layout) PDFs in seconds.</p>
          <Link href="/epc-tools/proposal-builder" className="btn btn-primary btn-arrow mt-1">Open proposal builder <span aria-hidden="true">→</span></Link>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Free embeddable widget</h3>
          <p className="small muted">Add the auto-resizing solar and battery simulator to your website with light or dark themes and English or Hindi labels.</p>
          <Link href="/for-installers/embed" className="btn btn-arrow mt-1">Get embed snippet <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </main>
  );
}
