import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { lookupDiscom } from "../../../../lib/fixtures.js";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const pack = lookupDiscom(id.toUpperCase());
  if (!pack) return { robots: { index: false, follow: false } };
  return { title: `${pack.id} Net Metering Rules (Fixture Preview)`, robots: { index: false, follow: true } };
}

export default async function DiscomNetMeteringPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pack = lookupDiscom(id.toUpperCase());
  if (!pack) notFound();

  return (
    <main className="container stack">
      <div className="card">
        <span className="badge badge-amber">Status: {pack.status} — {pack.meta?.confidence ?? "LOW"} confidence</span>
        <h1>{pack.id} Net Metering Rules &amp; Tariff Slabs</h1>
        <p className="muted">Regulator: {pack.regulator} • State: {pack.state} • Order Ref: {pack.tariffRef}</p>
        <h2>Domestic Tariff Slabs</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>From (kWh)</th><th>To (kWh)</th><th className="num">Rate (₹/kWh)</th></tr></thead>
            <tbody>
              {pack.slabs.map((s, i) => (
                <tr key={i}>
                  <td>{s.from}</td>
                  <td>{s.to ?? "Above"}</td>
                  <td className="num">{s.rate === null ? "BLOCKED (null)" : `₹${s.rate.toFixed(2)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Metering Parameters</h2>
        <ul>
          <li>Domestic mechanism: <strong>{pack.metering.domestic}</strong> ({pack.metering.settlement} settlement)</li>
          <li>C&amp;I mechanism: <strong>{pack.metering.ci}</strong></li>
          <li>Deemed feasibility limit: <strong>{pack.metering.deemedKw} kW</strong></li>
          <li>Export settlement rate: <strong>₹{pack.metering.exportRate}/kWh</strong></li>
          <li>Meter fees: 1-Ph ₹{pack.metering.meterFee.p1.toLocaleString("en-IN")} / 3-Ph ₹{pack.metering.meterFee.p3.toLocaleString("en-IN")}</li>
          <li>Virtual Net Metering (VNM): <strong>{pack.metering.vnm ? "Yes" : "No"}</strong></li>
        </ul>
        <div className="row-wrap mt-2"><Link href="/" className="btn btn-primary">Simulate With This DISCOM</Link></div>
      </div>
    </main>
  );
}
