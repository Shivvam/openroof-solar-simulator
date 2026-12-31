import Link from "next/link";
import React from "react";

export default function NotFound() {
  return (
    <main className="container">
      <header className="page-header">
        <div className="page-title-row">
          <h1>Page not found</h1>
          <span className="page-pill">404</span>
        </div>
        <p className="page-lead">
          This route does not match a verified dataset or valid system size. Pages without verified Tier-1 data are not published.
        </p>
      </header>
      <div className="row-wrap">
        <Link href="/" className="btn btn-primary btn-arrow">Open simulator <span aria-hidden="true">→</span></Link>
        <Link href="/solar-panel/bhopal/3kw-price" className="btn">Bhopal 3 kW fixture</Link>
      </div>
    </main>
  );
}
