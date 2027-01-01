"use client";
import Link from "next/link";
import React from "react";
import { CONSTANTS_V2 } from "@india-solar/engine";
import {
  SUBSIDY_V2_META,
  formatDutySummary,
  formatPriceBasis,
  formatSurchargeSummary,
  formatArchetypeLabel,
  getInverterInfo,
  getMatchingBatteryRefs,
  getModuleInfo,
  getStateTopupRows,
} from "../lib/dataSourcesV2.js";
import { UNIVERSAL_DISCOM_PACKS } from "../lib/v2DiscomRegistry.js";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function DataSourcesPanel({
  discomId,
  stateCode,
  panelW,
  inverterKva,
  topology,
  batKwh,
}: {
  discomId: string;
  stateCode: string;
  panelW: number;
  inverterKva: number;
  topology: string;
  batKwh: number;
}) {
  const u = UNIVERSAL_DISCOM_PACKS[discomId];
  const mod = getModuleInfo(panelW);
  const inv = getInverterInfo(inverterKva, topology);
  const batRefs = getMatchingBatteryRefs(topology === "ON_GRID" ? 0 : batKwh);
  const tl = SUBSIDY_V2_META.v2Timeline;
  const topups = getStateTopupRows();
  const activeTopup = topups.find((r) => r.code === stateCode)
    ?? topups.find((r) => r.code === "MP");
  const isSpecial = CONSTANTS_V2.cfa.special.includes(stateCode);

  return (
    <div className="card" id="data-sources">
      <div className="row-between">
        <div>
          <h3 style={{ margin: 0 }}>Data sources, policy basis &amp; verification status</h3>
          <p className="small muted" style={{ margin: "3px 0 0" }}>
            Vintage {CONSTANTS_V2.vintage} · Zero-fabrication policy: unverified items are flagged instead of estimated
          </p>
        </div>
        <Link href="/data-sources" className="btn btn-sm">All 21 DISCOMs &amp; sources →</Link>
      </div>

      <div className="grid-2 mt-2">
        <div className="card-muted">
          <div className="row-between">
            <strong className="small">Active tariff order ({discomId})</strong>
            {u && <span className={`badge ${u.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>{u.meta.confidence}</span>}
          </div>
          {u ? (
            <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
              <li><strong>{u.regulator}:</strong> {u.tariffRef} ({u.cycle.toLowerCase()} billing)</li>
              <li><strong>Archetype:</strong> {formatArchetypeLabel(u)}</li>
              <li><strong>Surcharges:</strong> {formatSurchargeSummary(u)}</li>
              <li><strong>Electricity duty:</strong> {formatDutySummary(u)}</li>
              {u.verificationBenchmarks && (
                <li>
                  <strong>Reference benchmarks (₹):</strong>{" "}
                  150u={u.verificationBenchmarks.kwh150Inr ?? "Blocked"} ·{" "}
                  350u={u.verificationBenchmarks.kwh350Inr ?? "Blocked"} ·{" "}
                  700u={u.verificationBenchmarks.kwh700Inr ?? "Blocked"}
                </li>
              )}
              <li>
                <Link href={`/discom/${u.id}/net-metering`}>Inspect full {u.id} tariff &amp; slabs →</Link>
              </li>
            </ul>
          ) : (
            <p className="small muted mt-1">Select a DISCOM to view its statutory order and bill benchmarks.</p>
          )}
        </div>

        <div className="card-muted">
          <div className="row-between">
            <strong className="small">PM Surya Ghar v2 timeline &amp; subsidy</strong>
            <span className="badge badge-green">Tier 1</span>
          </div>
          <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
            <li><strong>Applications (28 Dec 2026):</strong> {tl.appsAsOf20261228.toLocaleString("en-IN")} / {CONSTANTS_V2.scheme.applicationCap.toLocaleString("en-IN")} cap</li>
            <li><strong>Portal dates:</strong> Reopens {CONSTANTS_V2.scheme.reopensAt.slice(0, 10)} · Inverter update {tl.inverterDetailsUpdateBy} · <strong>JanSamarth cutoff {tl.janSamarthCutoffDate}</strong> · Close {CONSTANTS_V2.scheme.installSubmitBy}</li>
            <li><strong>Vendor cap:</strong> Reg. paused {tl.vendorRegistrationPausedFrom} · {tl.vendorActiveQueueCapPct}% active-queue cap</li>
            <li><strong>DBT payout lag:</strong> {tl.dbtStatutoryDays} days statutory SLA / ~{tl.dbtPracticalDays} days practical</li>
            <li><strong>Subsidy basis:</strong> Rated module DC ({CONSTANTS_V2.cfa.cfaBasis}) · {isSpecial ? "Special +10% tier" : "General tier"}</li>
            <li><strong>{stateCode} state top-up:</strong> {activeTopup?.status} — {activeTopup?.detail}</li>
            <li><strong>Loans:</strong> JanSamarth {CONSTANTS_V2.loans.jansamarth.ratePct}% (HIGH) · SBI {CONSTANTS_V2.loans.sbi.le2LRatePct}%/{CONSTANTS_V2.loans.sbi.ratePctAbove2L}% (<span className="muted">needs live check</span>)</li>
          </ul>
        </div>
      </div>

      <div className="grid-2 mt-2">
        <div className="card-muted">
          <div className="row-between">
            <strong className="small">Hardware &amp; compliance catalog</strong>
            <span className="badge">ALMM List-I / List-II</span>
          </div>
          <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
            {mod && (
              <li>
                <strong>Module:</strong> {mod.brand} {mod.model} ({mod.series}) · ALMM List-I modules / List-II cells ({mod.almmList2CellOrigin.includes("5.25GW") ? "Waaree 5.25 GW" : mod.almmList2CellOrigin}) · DCR status pending verification
                {mod.almmList1ModelId === null && <span className="muted"> · List-I ID pending</span>}
              </li>
            )}
            {inv && (
              <li>
                <strong>Inverter:</strong> {inv.brand} {inv.model} ({inv.kva} kVA, {inv.phase}, {inv.effPct}% eff.) ·{" "}
                <span className="muted">BIS CRS R# pending verification</span>
              </li>
            )}
            <li>
              <strong>Tax basis:</strong> CBIC Notif. 9/2025-IT(Rate) ({CONSTANTS_V2.gst.effective}) — 70:30 solar composite ({(CONSTANTS_V2.gst.compositeEffective * 100).toFixed(1)}%), standalone battery {Math.round(CONSTANTS_V2.gst.batteryStandaloneRate * 100)}% HSN 8507; canonical pre-GST engine avoids double-counting.
            </li>
            <li>
              <strong>Emissions:</strong> CEA {CONSTANTS_V2.emissions.ceaVintage} ({CONSTANTS_V2.emissions.gridWeightedAvgKgPerKwh} kg/kWh avg; {CONSTANTS_V2.emissions.treeLife25YrKg} kg/tree over 25 yrs).
            </li>
          </ul>
        </div>

        <div className="card-muted">
          <div className="row-between">
            <strong className="small">Battery catalog price basis ({batKwh > 0 && topology !== "ON_GRID" ? `${batKwh} kWh` : "On-Grid"})</strong>
            <span className="badge">{CONSTANTS_V2.gst.hybridBatteryGstMode === "SEPARATE_18_CONSERVATIVE" ? "18% conservative" : "Split"}</span>
          </div>
          {batRefs.length > 0 ? (
            <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
              {batRefs.map((m) => (
                <li key={m.brandModel}>
                  <strong>{m.brandModel}</strong> ({m.kwh} kWh) — {inr(m.priceInr)}{" "}
                  <span className="muted">({formatPriceBasis(m.gstInclusive, m.priceBasis)} · {m.confidence})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted" style={{ margin: "8px 0 0" }}>
              No battery selected. Switch to Solar + BESS to compare verified LFP market reference packs and their GST basis.
            </p>
          )}
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            Hybrid battery GST uses separate 18% HSN 8507 conservatively until CA confirms composite bundling. Loom SKU GST flags &amp; Aqueouss 15.36 kWh listing remain unverified.
          </p>
        </div>
      </div>
    </div>
  );
}
