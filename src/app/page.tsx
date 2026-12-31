import type { Metadata } from "next";
import React from "react";
import { AeoSummarySection } from "../components/AeoSummarySection.js";
import { JsonLd } from "../components/JsonLd.js";
import { SolarSimulatorApp } from "../components/SolarSimulatorApp.js";
import { buildSimulatorJsonLd } from "../lib/aeoSchema.js";
import { buildPageMetadata } from "../lib/seoMeta.js";

const HOME_TITLE = "OpenRoof — Open source solar BESS proposal maker";
const HOME_DESC =
  "OpenRoof is a free, 100% privacy-first, open-source (Apache-2.0) solar BESS proposal maker for India. No sign-up, browser-local meter parsing, PM Surya Ghar subsidy, 70:30 GST, and Sales & Engineer PDF proposals.";

export const metadata: Metadata = buildPageMetadata({
  title: HOME_TITLE,
  description: HOME_DESC,
  path: "/",
});

export default function HomePage() {
  const jsonLd = buildSimulatorJsonLd({
    path: "/",
    name: "OpenRoof — Open source solar BESS proposal maker",
    description: HOME_DESC,
  });

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>OpenRoof — solar BESS proposal maker</h1>
          <span className="page-pill">100% Free · No Sign-Up · ₹ INR</span>
          <span className="page-pill" style={{ background: "var(--green-soft)", color: "#065f46" }}>
            100% Privacy-First · Open Source (Apache-2.0)
          </span>
        </div>
        <p className="page-lead">
          Free India solar &amp; battery estimator: enter monthly usage and daily backup hours to see recommended
          solar + LFP BESS designs, itemized pricing, PM Surya Ghar subsidy, GST, and custom proposal PDFs.
        </p>
        <div className="trust-strip">
          <span className="trust-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span><strong>100% privacy-first:</strong> smart-meter files stay in your browser, no login, no forced lead capture</span>
          </span>
          <span className="trust-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
            </svg>
            <span><strong>Open source:</strong> transparent Apache-2.0 physics &amp; tariff engine</span>
          </span>
        </div>
      </header>

      <SolarSimulatorApp />

      <AeoSummarySection />
    </main>
  );
}
