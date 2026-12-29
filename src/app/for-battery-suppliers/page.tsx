import Link from "next/link";
import React from "react";

export default function ForBatterySuppliersPage() {
  return (
    <main className="container stack">
      <div className="card">
        <h1>For Battery Suppliers</h1>
        <p className="muted">
          Compare LFP vs lead-acid hybrid backup ROI, ToD arbitrage potential, and outage resilience (VoLL) across Indian cities with transparent bill-only vs resilience verdicts.
        </p>
        <div className="row-wrap mt-2">
          <Link href="/battery-supplier/bhopal" className="btn btn-primary">View Bhopal Battery Analysis</Link>
          <Link href="/" className="btn">Run Simulator</Link>
        </div>
      </div>
    </main>
  );
}
