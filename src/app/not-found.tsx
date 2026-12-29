import Link from "next/link";
import React from "react";

export default function NotFound() {
  return (
    <main className="container">
      <div className="card">
        <h1>404 — Page Not Found</h1>
        <p className="muted">
          This route does not match a verified dataset or valid system size. Pages without verified Tier-1 data are not published.
        </p>
        <div className="row-wrap mt-2">
          <Link href="/" className="btn btn-primary">Open Simulator</Link>
          <Link href="/solar-panel/bhopal/3kw-price" className="btn">Bhopal 3 kW Fixture</Link>
        </div>
      </div>
    </main>
  );
}
