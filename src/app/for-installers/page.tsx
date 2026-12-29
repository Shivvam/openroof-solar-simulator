import Link from "next/link";
import React from "react";

export default function ForInstallersPage() {
  return (
    <main className="container stack">
      <div className="card">
        <h1>For Solar Installers (EPC)</h1>
        <p className="muted">
          Homeowners see simulation results first. Under DPDP privacy rules, contact details are released only to the single installer a homeowner explicitly selects,
          and city matching activates only with at least 3 verified PM Surya Ghar partners.
        </p>
        <div className="row-wrap mt-2">
          <Link href="/epc-tools/proposal-builder" className="btn btn-primary">Open Proposal Builder</Link>
          <Link href="/for-installers/embed" className="btn">Get Free Embed Widget</Link>
        </div>
      </div>
    </main>
  );
}
