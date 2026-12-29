import type { Metadata } from "next";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function HousingSocietyPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  return (
    <main className="container"><div className="card">
      <span className="badge badge-amber">noindex — pending unique RWA/VNM dataset</span>
      <h1>Solar for Housing Societies (RWA) in {city}</h1>
      <p className="muted">PM Surya Ghar RWA CFA covers ₹18,000/kW (up to 3 kW/home, max 500 kW; special states ₹19,800/kW) when no individual plants hold subsidy.</p>
      <Link href="/" className="btn btn-primary mt-1">Open Simulator</Link>
    </div></main>
  );
}
