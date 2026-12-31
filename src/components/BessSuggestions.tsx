"use client";
import React from "react";
import { CONSTANTS_V2, type RichSimulationV2Result } from "@india-solar/engine";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/**
 * Single-source BESS design suggestion cards backed directly by engine sweepBatteriesV2 output.
 * Zero local GST or backup-runtime recalculation (Rs 0 delta between card and hero state).
 */
export function BessSuggestions({
  v2,
  topology,
  batKwh,
  outageHrs,
  onSelect,
}: {
  v2: RichSimulationV2Result;
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  batKwh: number;
  outageHrs: number;
  onSelect: (nextTopology: "ON_GRID" | "HYBRID", nextKwh: number) => void;
}) {
  const activeKwh = topology === "ON_GRID" ? 0 : batKwh;
  const recRow = outageHrs <= 0
    ? v2.sweep[0]
    : (v2.sweep.find((r) => r.kwh > 0 && r.backupHours.eveningPeakCritical >= outageHrs) ?? v2.sweep[v2.sweep.length - 1]);

  return (
    <section className="section-band" aria-label="Solar and BESS design suggestions">
      <div className="row-between mb-1">
        <div>
          <h2 style={{ margin: 0 }}>Solar + BESS design suggestions &amp; pricing</h2>
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            Paired with your {v2.sizing.kwp.toFixed(1)} kW array · Prices include split GST ({Math.round(CONSTANTS_V2.gst.compositeEffective * 1000) / 10}% solar + {Math.round(CONSTANTS_V2.gst.batteryStandaloneRate * 100)}% LFP BESS). Click any option to apply.
          </p>
        </div>
        <span className="badge">
          LFP · {CONSTANTS_V2.battery.LFP.cycles.toLocaleString("en-IN")} cycles · {CONSTANTS_V2.battery.LFP.years} yr life
        </span>
      </div>

      <div className="bess-grid mt-2">
        {v2.sweep.map((row) => {
          const isSelected = activeKwh === row.kwh;
          const isRec = row.kwh === recRow?.kwh;
          const isGridOnly = row.kwh === 0;
          const title = isGridOnly
            ? "Solar Only"
            : row.kwh <= 2.56
              ? "Starter BESS"
              : row.kwh <= 5.12
                ? "Everyday Hybrid"
                : row.kwh <= 10.24
                  ? "Whole-Home BESS"
                  : "Max Resilience";

          return (
            <button
              key={row.kwh}
              type="button"
              className={`bess-card ${isSelected ? "active" : ""}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(isGridOnly ? "ON_GRID" : "HYBRID", isGridOnly ? 0 : row.kwh)}
            >
              <div className="row-between" style={{ width: "100%", gap: 6 }}>
                <span className="bess-title">{title}</span>
                {isRec && <span className="badge bess-rec">Recommended</span>}
              </div>

              <div className="bess-size">
                {isGridOnly ? "0 kWh" : `${row.kwh} kWh`}
                <span className="bess-chem">{isGridOnly ? "On-Grid" : "LFP BESS"}</span>
              </div>

              <div className="bess-price">{inr(row.netCapex)}</div>
              <div className="bess-meta">
                {isGridOnly
                  ? "No battery backup"
                  : `+${inr(row.bessDeltaGrossInr)} incl. GST · ~${row.backupHours.eveningPeakCritical}h eve / ${row.backupHours.withOneInverterAc}h w/ AC`}
              </div>

              <div className="bess-stats">
                <span>Self-suff {row.selfSufficiencyPct}%</span>
                <span>Save {inr(row.annualSaving)}/yr</span>
              </div>

              <div className="row-wrap" style={{ marginTop: 8, gap: 6 }}>
                <span className={`badge ${row.verdictBill === "YES" ? "badge-green" : row.verdictBill === "NO" ? "badge-red" : "badge-amber"}`}>
                  Bill: {row.verdictBill}
                </span>
                <span className={`badge ${row.verdictResilience === "YES" ? "badge-green" : row.verdictResilience === "NO" ? "badge-red" : "badge-amber"}`}>
                  Outage: {row.verdictResilience}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
