import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "India Solar Sim — Rooftop Solar, Battery & Subsidy Simulator",
    template: "%s | India Solar Sim",
  },
  description:
    "India-only rooftop solar, LFP/lead-acid battery, PM Surya Ghar subsidy, composite GST, and DISCOM net-metering simulator with dual-pack PDF proposals.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://indiasolarsim.in"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <header className="site-header">
          <div className="header-inner">
            <Link href="/" className="brand">
              <span className="brand-dot" aria-hidden="true" />
              India Solar Sim
            </Link>
            <nav className="nav" aria-label="Primary navigation">
              <Link href="/">Simulator</Link>
              <Link href="/solar-subsidy/madhya-pradesh">Subsidy</Link>
              <Link href="/solar-panel/bhopal">City Prices</Link>
              <Link href="/discom/MPMKVVCL/net-metering">Net Metering</Link>
              <Link href="/epc-tools/size-calculator">EPC Tools</Link>
              <Link href="/for-installers">For Installers</Link>
              <Link href="/for-installers/embed">Embed</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="footer-inner">
            <div>
              <strong>India Solar Sim</strong> — Independent India rooftop solar &amp; battery modeling tool.
              Physics harness adapted from Apache-2.0 licensed open-source concepts (not affiliated with Energy Simulator).
            </div>
            <div className="small">
              Data notice: Tariffs, meter fees, and OEM electrical specs bundled in this build include synthetic/reference fixtures
              flagged as <code>FIXTURE</code> or <code>LOW</code> confidence until confirmed against Tier-1 SERC orders.
            </div>
            <div className="row-wrap small">
              <Link href="/for-battery-suppliers">Battery Suppliers</Link>
              <Link href="/epc-tools/proposal-builder">Proposal Builder</Link>
              <Link href="/hi/solar-subsidy/madhya-pradesh">हिन्दी</Link>
              <Link href="/llms.txt">llms.txt</Link>
              <Link href="/robots.txt">robots.txt</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
