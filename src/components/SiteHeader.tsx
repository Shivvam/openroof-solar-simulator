"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";

const NAV_ITEMS = [
  { href: "/", label: "Simulator", match: (p: string) => p === "/" },
  { href: "/solar-subsidy/madhya-pradesh", label: "Subsidy", match: (p: string) => p.startsWith("/solar-subsidy") || p.startsWith("/hi/solar-subsidy") },
  { href: "/solar-panel", label: "City Prices", match: (p: string) => p.startsWith("/solar-panel") || p.startsWith("/hi/solar-panel") },
  { href: "/discom", label: "Net Metering", match: (p: string) => p.startsWith("/discom") },
  { href: "/epc-tools/size-calculator", label: "EPC Tools", match: (p: string) => p.startsWith("/epc-tools") },
  { href: "/blog", label: "Blog", match: (p: string) => p.startsWith("/blog") },
];

export function SiteHeader() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/embed")) return null;

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
          OpenRoof
        </Link>
        <div className="nav-wrap">
          <nav className="nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={item.match(pathname) ? "active" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="header-cta">
          <Link href="/for-installers/embed" className="pill-btn pill-btn-ghost">Embed</Link>
          <Link href="/epc-tools/proposal-builder" className="pill-btn pill-btn-dark">Proposal PDF →</Link>
        </div>
      </div>
    </header>
  );
}
