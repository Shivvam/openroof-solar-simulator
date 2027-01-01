import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { CONSTANTS_V2 } from "@india-solar/engine";
import { JsonLd } from "../../components/JsonLd.js";
import {
  ELECTRICAL_CATALOG_V2,
  PRICES_CATALOG_V2,
  SUBSIDY_V2_META,
  formatArchetypeLabel,
  formatDutySummary,
  formatPriceBasis,
  formatSurchargeSummary,
  getAllV2DiscomsSorted,
  getStateTopupRows,
  isDiscomBlocked,
} from "../../lib/dataSourcesV2.js";
import { SITE_URL } from "../../lib/seoData.js";
import { buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const PAGE_TITLE = "Data Sources, Tariff Audit & v2 Coverage";
const PAGE_DESC = "Source-linked data ledger for OpenRoof v2: 21 DISCOM tariff packs across 8 states, PM Surya Ghar timeline, state top-ups, ALMM List-I modules / List-II cells, BIS status, and battery price basis.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/data-sources",
});

export default function DataSourcesPage() {
  const discoms = getAllV2DiscomsSorted();
  const topups = getStateTopupRows();
  const tl = SUBSIDY_V2_META.v2Timeline;
  const modules = Object.entries(ELECTRICAL_CATALOG_V2.modules);
  const objectionEmail = (process.env.NEXT_PUBLIC_OBJECTION_EMAIL ?? "").trim();
  const objectionSubject = `Data Source Objection — OpenRoof (v2, vintage ${CONSTANTS_V2.vintage})`;
  const objectionBody = [
    `Page: ${SITE_URL}/data-sources`,
    `Data vintage: ${CONSTANTS_V2.vintage}`,
    "",
    "Item / DISCOM / Policy field:",
    "Current value shown:",
    "Correction / Objection details:",
    "Primary source URL (SERC order / gazette / OEM sheet):",
  ].join("\n");
  const objectionHref = `mailto:${objectionEmail}?subject=${encodeURIComponent(objectionSubject)}&body=${encodeURIComponent(objectionBody)}`;

  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: "/data-sources",
        name: PAGE_TITLE,
        description: PAGE_DESC,
        pageType: "AboutPage",
        extra: [{ "@type": "Dataset", name: "OpenRoof v2 Tariff & Policy Ledger", description: PAGE_DESC, url: `${SITE_URL}/data-sources`, license: "https://www.apache.org/licenses/LICENSE-2.0" }],
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Data sources &amp; v2 coverage</h1>
          <span className="page-pill">Vintage {CONSTANTS_V2.vintage} · Zero-fabrication policy</span>
        </div>
        <p className="page-lead">
          Source-linked statutory tariffs, PM Surya Ghar timeline, state top-ups, ALMM List-I modules / List-II cells, and battery market references.
          Every unverified field is marked <strong>Pending / Blocked</strong> rather than guessed.
        </p>
        <div className="row-wrap mt-2">
          <a href={objectionHref} className="btn btn-primary btn-sm">Raise an Objection (Email) →</a>
          {!objectionEmail && (
            <span className="small muted">Opens your email client with a pre-filled subject &amp; objection template.</span>
          )}
        </div>
      </header>

      <div className="stack">
        <div className="grid-4">
          <div className="kpi"><div className="kpi-label">DISCOM packs (v2)</div><div className="kpi-value">20 / 21</div><div className="small muted">1 blocked (NDMC PPAC)</div></div>
          <div className="kpi"><div className="kpi-label">States / UTs covered</div><div className="kpi-value">8</div><div className="small muted">DL, GJ, KA, KL, MH, MP, TG, TN</div></div>
          <div className="kpi"><div className="kpi-label">PMSG apps (28 Dec)</div><div className="kpi-value">96.77 L</div><div className="small muted">of 1.00 Cr cap</div></div>
          <div className="kpi"><div className="kpi-label">JanSamarth cutoff</div><div className="kpi-value" style={{ fontSize: "1.2rem" }}>{tl.janSamarthCutoffDate}</div><div className="small muted">DBT {tl.dbtStatutoryDays}d / ~{tl.dbtPracticalDays}d</div></div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>PM Surya Ghar v2 timeline, GST &amp; loan status</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Policy item</th><th>v2 Value</th><th>Verification note</th></tr></thead>
              <tbody>
                <tr><td>Portal pause / reopen</td><td>{CONSTANTS_V2.scheme.pausedFrom} → {CONSTANTS_V2.scheme.reopensAt.slice(0, 10)}</td><td>PIB PRID 2351419 &amp; EPC trackers</td></tr>
                <tr><td>Vendor registration pause</td><td>{tl.vendorRegistrationPausedFrom} ({tl.vendorActiveQueueCapPct}% queue cap)</td><td>Verify primary MNRE OM PDF</td></tr>
                <tr><td>Mode-switch lock / Give-It-Up</td><td>{tl.modeSwitchLastDate} / {tl.giveItUpOpenDate}</td><td>pmsuryaghar.gov.in</td></tr>
                <tr><td>Inverter update / JanSamarth cutoff</td><td>{tl.inverterDetailsUpdateBy} / <strong>{tl.janSamarthCutoffDate}</strong></td><td>Updated from 2027-02-27</td></tr>
                <tr><td>Scheme close / Extension</td><td>{CONSTANTS_V2.scheme.installSubmitBy} (none ordered)</td><td>No Phase 2.0 gazetted yet</td></tr>
                <tr><td>DBT payout lag</td><td>{tl.dbtStatutoryDays}d statutory / ~{tl.dbtPracticalDays}d practical</td><td>MNRE Clause 6(t) vs field timing</td></tr>
                <tr><td>Central CFA basis</td><td>{CONSTANTS_V2.cfa.cfaBasis} (₹78k / ₹85.8k)</td><td>Rated DC module capacity</td></tr>
                <tr><td>GST (CBIC 9/2025-IT(Rate))</td><td>70:30 = {(CONSTANTS_V2.gst.compositeEffective * 100).toFixed(1)}% solar · 18% HSN 8507 BESS</td><td>{CONSTANTS_V2.gst.hybridBatteryGstMode}</td></tr>
                <tr><td>JanSamarth / SBI loans</td><td>JanSamarth {CONSTANTS_V2.loans.jansamarth.ratePct}% · SBI {CONSTANTS_V2.loans.sbi.le2LRatePct}%/{CONSTANTS_V2.loans.sbi.ratePctAbove2L}%</td><td>SBI flagged NEEDS_LIVE_CHECK</td></tr>
                <tr><td>Grid emissions</td><td>CEA {CONSTANTS_V2.emissions.ceaVintage}</td><td>{CONSTANTS_V2.emissions.gridWeightedAvgKgPerKwh} kg/kWh avg · {CONSTANTS_V2.emissions.treeLife25YrKg} kg/tree</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>State top-up rules (v2)</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>State(s)</th><th>Status</th><th>Rule / audit note</th></tr></thead>
              <tbody>
                {topups.map((r) => (
                  <tr key={r.code}>
                    <td><strong>{r.label}</strong></td>
                    <td><span className={`badge ${r.status === "Active" ? "badge-green" : r.status === "Central only" ? "" : "badge-amber"}`}>{r.status}</span></td>
                    <td>{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>All 21 DISCOM tariff packs (v2 schema)</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>DISCOM</th><th>State</th><th>Archetype</th><th>Surcharges &amp; duty</th><th>Benchmarks (150/350/700u)</th><th>Status</th></tr></thead>
              <tbody>
                {discoms.map((u) => {
                  const blocked = isDiscomBlocked(u);
                  return (
                    <tr key={u.id}>
                      <td><Link href={`/discom/${u.id}/net-metering`}><strong>{u.id}</strong></Link></td>
                      <td>{u.state}</td>
                      <td className="small">{formatArchetypeLabel(u)}</td>
                      <td className="small">{formatSurchargeSummary(u)} · Duty: {formatDutySummary(u)}</td>
                      <td className="small num">
                        {u.verificationBenchmarks
                          ? `${u.verificationBenchmarks.kwh150Inr ?? "null"} / ${u.verificationBenchmarks.kwh350Inr ?? "null"} / ${u.verificationBenchmarks.kwh700Inr ?? "null"}`
                          : "—"}
                      </td>
                      <td>
                        <span className={`badge ${blocked ? "badge-red" : u.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>
                          {blocked ? "BLOCKED" : u.meta.confidence}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid-2">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Modules &amp; inverters (ALMM / BIS)</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Watt</th><th>Model</th><th>DCR status</th><th>List-I ID</th></tr></thead>
                <tbody>
                  {modules.map(([w, m]) => (
                    <tr key={w}>
                      <td>{w} W</td>
                      <td>{m.brand} {m.model}</td>
                      <td><span className="badge badge-amber">Pending verification</span></td>
                      <td className="small muted">{m.almmList1ModelId ?? "Pending"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted mt-1">
              Inverters ({ELECTRICAL_CATALOG_V2.inverters.length} Solis on-grid, {ELECTRICAL_CATALOG_V2.hybridInverters.length} Deye hybrid): BIS CRS R# is <strong>null (BLOCKED_VERIFICATION)</strong> until confirmed on crsbis.in.
            </p>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Battery price basis (LFP &amp; Lead-Acid)</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Model</th><th className="num">kWh</th><th className="num">Price</th><th>GST basis</th></tr></thead>
                <tbody>
                  {[...PRICES_CATALOG_V2.lfpBatteryPacks, ...PRICES_CATALOG_V2.leadAcidTubular].map((p) => (
                    <tr key={p.brandModel}>
                      <td className="small">{p.brandModel}</td>
                      <td className="num">{p.kwh}</td>
                      <td className="num">{inr(p.priceInr)}</td>
                      <td><span className={`badge ${p.gstInclusive === true ? "badge-green" : "badge-amber"}`}>{formatPriceBasis(p.gstInclusive, p.priceBasis)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
