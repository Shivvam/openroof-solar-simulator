import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { JsonLd } from "../../../components/JsonLd.js";
import { SITE_URL } from "../../../lib/seoData.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

const PAGE_TITLE = "Free Embeddable Solar Simulator Widget";
const PAGE_DESC =
  "Embed the free, auto-resizing, privacy-first India solar + BESS simulator on your website with light/dark theme and English/Hindi support.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/for-installers/embed",
});

export default function ForInstallersEmbedPage() {
  const snippet = `<iframe src="${SITE_URL}/embed?state=MP&city=Bhopal&pincode=462016&discom=MPMKVVCL&theme=light&lang=en&mode=homeowner" style="width:100%;border:0;min-height:560px" title="OpenRoof"></iframe>
<script>
window.addEventListener("message", (e) => {
  if (e.data?.type === "INDIA_SOLAR_SIM_HEIGHT") {
    const f = document.querySelector('iframe[title="OpenRoof"]');
    if (f) f.style.height = e.data.height + "px";
  }
});
</script>`;
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: "/for-installers/embed",
        name: PAGE_TITLE,
        description: PAGE_DESC,
        breadcrumbs: [{ name: "Home", path: "/" }, { name: "For Installers", path: "/for-installers" }, { name: "Embed Widget", path: "/for-installers/embed" }],
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Free embeddable simulator</h1>
          <span className="page-pill">iframe · Auto-resize</span>
        </div>
        <p className="page-lead">
          Add the free India solar and battery simulator to your website. Customize state, city, pincode, DISCOM, theme (light/dark), language (en/hi), and mode (homeowner/epc).
        </p>
      </header>
      <div className="card">
        <pre style={{ background: "#0a0a0a", color: "#f5f5f5", padding: 18, borderRadius: 12, overflowX: "auto", fontSize: "0.84rem", margin: 0 }}>
          <code>{snippet}</code>
        </pre>
        <div className="row-wrap mt-2">
          <Link href="/embed?state=MP&city=Bhopal&pincode=462016&discom=MPMKVVCL" className="btn btn-primary btn-arrow">Preview live embed <span aria-hidden="true">→</span></Link>
          <Link href="/for-installers" className="btn">Back to installers</Link>
        </div>
      </div>
    </main>
  );
}
