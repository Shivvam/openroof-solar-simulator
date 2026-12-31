import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { DiscomFinder } from "../../../../components/DiscomFinder.js";
import { JsonLd } from "../../../../components/JsonLd.js";
import {
  formatArchetypeLabel,
  formatDutySummary,
  getAllV2DiscomsSorted,
  isDiscomBlocked,
} from "../../../../lib/dataSourcesV2.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../../lib/seoMeta.js";
import { DISCOM_ANCHORS_V2, UNIVERSAL_DISCOM_PACKS } from "../../../../lib/v2DiscomRegistry.js";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const u = UNIVERSAL_DISCOM_PACKS[id.toUpperCase()];
  if (!u) return { robots: { index: false, follow: false } };
  return buildPageMetadata({
    title: `${u.id} Tariff & Net Metering Rules (${u.state})`,
    description: `${u.regulator} (${u.state}) residential tariff slabs, fixed charges, surcharges, duty, export rate, and net metering rules for ${u.id} (${u.tariffRef}).`,
    path: `/discom/${u.id}/net-metering`,
    type: "article",
    robots: { index: false, follow: true },
  });
}

export default async function DiscomNetMeteringPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = UNIVERSAL_DISCOM_PACKS[id.toUpperCase()];
  if (!u) notFound();
  const blocked = isDiscomBlocked(u);
  const all = getAllV2DiscomsSorted();

  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: `/discom/${u.id}/net-metering`,
        name: `${u.id} Tariff & Net Metering Rules`,
        description: `${u.regulator} (${u.state}) tariff slabs, fixed charges, surcharges, duty, and net metering rules for ${u.id}.`,
        pageType: "TechArticle",
        breadcrumbs: [{ name: "Home", path: "/" }, { name: "DISCOMs", path: "/discom" }, { name: u.id, path: `/discom/${u.id}/net-metering` }],
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>{u.id} tariff &amp; net metering</h1>
          <span className="page-pill">{u.status} · {u.meta.confidence} confidence · {blocked ? "Blocked" : "Simulatable"}</span>
        </div>
        <p className="page-lead">
          {u.regulator} ({u.state}) · {u.tariffRef} · {u.cycle} billing · {formatArchetypeLabel(u)}
        </p>
      </header>

      <div className="stack">
        <DiscomFinder currentDiscomId={u.id} compact />
        {blocked && (
          <div className="alert alert-error">
            <strong>Simulation held back:</strong> One or more mandatory surcharge fields are <code>null</code> pending primary regulatory order confirmation (no fabricated values used).
          </div>
        )}

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Energy charges ({u.energyModel.mode})</h2>
          {u.energyModel.groups ? u.energyModel.groups.map((g) => (
            <div key={g.groupCode} className="mb-1">
              <div className="small"><strong>{g.groupCode}</strong> ({g.mode}, up to {g.maxCycleUnits ?? "above"} {u.cycle === "BIMONTHLY" ? "bi-monthly" : "monthly"} units)</div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>From (kWh)</th><th>To (kWh)</th><th className="num">Rate (₹/kWh)</th></tr></thead>
                  <tbody>
                    {g.slabs.map((s, i) => (
                      <tr key={i}>
                        <td>{s.from}</td><td>{s.to ?? "Above"}</td>
                        <td className="num">{s.rate === null ? "BLOCKED (null)" : `₹${s.rate.toFixed(2)}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>From (kWh)</th><th>To (kWh)</th><th className="num">Urban (₹/kWh)</th>{u.energyModel.ruralSlabs && <th className="num">Rural (₹/kWh)</th>}</tr></thead>
                <tbody>
                  {(u.energyModel.slabs ?? []).map((s, i) => (
                    <tr key={i}>
                      <td>{s.from}</td><td>{s.to ?? "Above"}</td>
                      <td className="num">{s.rate === null ? "BLOCKED (null)" : `₹${s.rate.toFixed(2)}`}</td>
                      {u.energyModel.ruralSlabs && (
                        <td className="num">{u.energyModel.ruralSlabs[i]?.rate != null ? `₹${u.energyModel.ruralSlabs[i].rate!.toFixed(2)}` : "—"}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="small muted mt-1">
            Wheeling charge: {u.energyModel.wheelingIncludedInSlabs ? `Included in slabs (₹${u.energyModel.wheelingPerKwh.toFixed(2)}/kWh)` : `₹${u.energyModel.wheelingPerKwh.toFixed(2)}/kWh separate`}
          </p>
        </div>

        <div className="grid-2">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Fixed charges &amp; duty</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Mode: <strong>{u.fixedModel.mode}</strong></p>
            {u.fixedModel.flatByPhase && (
              <p className="small">1-Phase: <strong>₹{u.fixedModel.flatByPhase.p1}/mo</strong> · 3-Phase: <strong>₹{u.fixedModel.flatByPhase.p3}/mo</strong></p>
            )}
            {u.fixedModel.perKwFlat && (
              <p className="small">
                <strong>₹{u.fixedModel.perKwFlat.ratePerKw}/kW/mo</strong>
                {u.fixedModel.perKwFlat.highUsageThresholdUnits != null && ` (₹${u.fixedModel.perKwFlat.highUsageRatePerKw}/kW above ${u.fixedModel.perKwFlat.highUsageThresholdUnits} u)`}
              </p>
            )}
            {u.fixedModel.loadBands && (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Load band (kW)</th><th className="num">Rate (₹)</th><th>Basis</th></tr></thead>
                  <tbody>
                    {u.fixedModel.loadBands.map((b, i) => (
                      <tr key={i}><td>{b.minKw}–{b.maxKw ?? "+"}</td><td className="num">₹{b.rate}</td><td>{b.basis}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {u.fixedModel.deemedLoadRule && (
              <div className="small">
                {u.fixedModel.deemedLoadRule.belowThresholdBands.map((b) => (
                  <div key={`${b.from}-${b.to}`}>{b.from}–{b.to} u: Urban ₹{b.urban} / Rural ₹{b.rural}</div>
                ))}
                <div className="mt-1">Above {u.fixedModel.deemedLoadRule.aboveThresholdUnits} u: <strong>ceil(u / {u.fixedModel.deemedLoadRule.unitsPerStep}) × ₹{u.fixedModel.deemedLoadRule.urbanPerStep}</strong> urban (₹{u.fixedModel.deemedLoadRule.ruralPerStep} rural)</div>
              </div>
            )}
            {u.fixedModel.consumptionBands && (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Units (kWh)</th><th className="num">1-Ph (₹)</th><th className="num">3-Ph (₹)</th></tr></thead>
                  <tbody>
                    {u.fixedModel.consumptionBands.map((b, i) => (
                      <tr key={i}>
                        <td>{b.from}–{b.to ?? "+"}</td>
                        <td className="num">{b.p1 === null ? "BLOCKED (null)" : `₹${b.p1}`}</td>
                        <td className="num">{b.p3 === null ? "BLOCKED (null)" : `₹${b.p3}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="small mt-1"><strong>Electricity duty:</strong> {formatDutySummary(u)}</p>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Surcharges &amp; benchmarks</h2>
            {u.surcharges.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Code</th><th>Basis</th><th className="num">Value</th><th>Vintage</th></tr></thead>
                  <tbody>
                    {u.surcharges.map((s) => (
                      <tr key={s.code}>
                        <td><strong>{s.code}</strong></td>
                        <td>{s.basis}</td>
                        <td className="num">{s.basis === "CONSUMPTION_BANDED_FLAT" ? "Banded ₹" : s.value === null ? "BLOCKED (null)" : s.value}</td>
                        <td>{s.vintage ?? (s.dynamicMonthly ? "Monthly" : "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="small muted">No separate surcharges listed in order.</p>}

            {u.verificationBenchmarks && (
              <div className="mt-2 small">
                <strong>3-point statutory benchmarks (±3% gate):</strong>
                <div>150 u: <strong>{u.verificationBenchmarks.kwh150Inr !== null ? `₹${u.verificationBenchmarks.kwh150Inr.toFixed(2)}` : "BLOCKED"}</strong> · 350 u: <strong>{u.verificationBenchmarks.kwh350Inr !== null ? `₹${u.verificationBenchmarks.kwh350Inr.toFixed(2)}` : "BLOCKED"}</strong> · 700 u: <strong>{u.verificationBenchmarks.kwh700Inr !== null ? `₹${u.verificationBenchmarks.kwh700Inr.toFixed(2)}` : "BLOCKED"}</strong></div>
                <div className="muted">{u.verificationBenchmarks.assumptions}</div>
              </div>
            )}
          </div>
        </div>

        <div className="assumptions-card">
          <div className="assumptions-title">Metering, fees &amp; provenance citation</div>
          <ul>
            <li>Domestic: <strong>{u.metering.domestic}</strong> ({u.metering.settlement}) · C&amp;I: <strong>{u.metering.ci ?? "NET_BILLING"}</strong> · VNM: <strong>{u.metering.vnm ? "Yes" : "No"}</strong></li>
            <li>Deemed limit: <strong>{u.metering.deemedKw ?? 10} kW</strong> · DT cap: <strong>{u.metering.dtCapPct != null ? `${u.metering.dtCapPct}%` : "BLOCKED"}</strong> · Export rate: <strong>{u.metering.exportRate != null ? `₹${u.metering.exportRate}/kWh` : "BLOCKED"}</strong></li>
            <li>Fees: Application {u.metering.fees?.applicationFee != null ? `₹${u.metering.fees.applicationFee.toLocaleString("en-IN")}` : "BLOCKED"} · Lab test 1-Ph {u.metering.fees?.labTestingFee?.p1 != null ? `₹${u.metering.fees.labTestingFee.p1.toLocaleString("en-IN")}` : "BLOCKED"} / 3-Ph {u.metering.fees?.labTestingFee?.p3WholeCurrent != null ? `₹${u.metering.fees.labTestingFee.p3WholeCurrent.toLocaleString("en-IN")}` : "BLOCKED"}</li>
            {u.freeUnits && <li>Opt-in subsidy scheme: <strong>{u.freeUnits.schemeName}</strong> (disabled by default; {u.freeUnits.basis})</li>}
            <li><strong>Citation:</strong> {u.meta.citation}</li>
          </ul>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Browse all 21 v2 DISCOM packs</h3>
          <div className="row-wrap" style={{ gap: 6 }}>
            {all.map((d) => (
              <Link key={d.id} href={`/discom/${d.id}/net-metering`} className={`btn btn-sm ${d.id === u.id ? "btn-primary" : ""}`}>
                {d.id} ({d.state})
              </Link>
            ))}
          </div>
        </div>

        <div>
          <Link
            href={DISCOM_ANCHORS_V2[u.id] ? `/?pincode=${encodeURIComponent(DISCOM_ANCHORS_V2[u.id].pincode)}&discom=${encodeURIComponent(u.id)}` : `/?discom=${encodeURIComponent(u.id)}`}
            className="btn btn-primary btn-arrow"
          >
            Simulate with {u.id} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
