"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";

export function SiteFooter() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/embed")) return null;

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <Link href="/" className="footer-brand">
            <span className="brand-mark" aria-hidden="true" style={{ background: "#ffffff" }}>
              <i style={{ background: "#0a0a0a" }} /><i style={{ background: "#0a0a0a" }} />
              <i style={{ background: "#0a0a0a" }} /><i style={{ background: "#0a0a0a" }} />
            </span>
            OpenRoof
          </Link>
          <p className="small" style={{ color: "rgba(255,255,255,0.58)", marginTop: 14, maxWidth: 320 }}>
            Free, open-source solar and battery proposal maker for India (35,040-step IST simulation).
          </p>
        </div>
        <div className="footer-col">
          <h4>Tools</h4>
          <ul>
            <li><Link href="/">Solar + BESS Simulator</Link></li>
            <li><Link href="/epc-tools/battery-simulator">Battery Backup Simulator</Link></li>
            <li><Link href="/epc-tools/solar-calculator">Free Solar Estimator</Link></li>
            <li><Link href="/epc-tools/proposal-builder">Proposal &amp; BOM Builder</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Guides</h4>
          <ul>
            <li><Link href="/solar-subsidy/madhya-pradesh">State Subsidies</Link></li>
            <li><Link href="/solar-panel">City Prices</Link></li>
            <li><Link href="/discom">DISCOM Net Metering</Link></li>
            <li><Link href="/blog">Blog &amp; Guides</Link></li>
            <li><Link href="/hi/solar-subsidy/madhya-pradesh">हिन्दी गाइड</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Partners</h4>
          <ul>
            <li><Link href="/for-installers">For Installers</Link></li>
            <li><Link href="/for-installers/embed">Free Embed Widget</Link></li>
            <li><Link href="/for-battery-suppliers">Battery Suppliers</Link></li>
            <li><Link href="/data-sources">Data Sources (v2)</Link></li>
            <li><Link href="/llms.txt">llms.txt</Link></li>
            <li><Link href="/llms-full.txt">llms-full.txt</Link></li>
            <li><Link href="/openapi.json">openapi.json</Link></li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <span>Physics harness adapted from Apache-2.0 open-source concepts (not affiliated with Energy Simulator).</span>
        <span>Estimates use indicative tariffs &amp; specs. Verify with your DISCOM before purchase.</span>
      </div>
    </footer>
  );
}
