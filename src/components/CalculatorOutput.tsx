"use client";
import React from "react";
import { CONSTANTS_V2, humanizeWarning, type RichSimulationV2Result } from "@india-solar/engine";
import { RoofArrayCanvas } from "./RoofArrayCanvas.js";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function CalculatorOutput({
  v2,
  running,
  error,
  kwpFallback,
  panelW,
  topology,
  batKwh,
  compact = false,
}: {
  v2: RichSimulationV2Result | null;
  running: boolean;
  error: string | null;
  kwpFallback: number;
  panelW: number;
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  batKwh: number;
  compact?: boolean;
}) {
  const kwp = v2?.sizing.kwp ?? kwpFallback;
  const panels = v2?.sizing.panels ?? Math.ceil((kwpFallback * 1000) / panelW);
  const hasBess = topology !== "ON_GRID";
  const inv = v2?.cashflow.invoice;
  const netTotal = v2?.cashflow.netCapex ?? 0;
  const bessGross = inv ? Math.round(inv.bessPreGst + inv.gstBess) : 0;
  const solarNet = Math.max(0, netTotal - bessGross);
  const bh = v2?.dispatch.backupHours;

  return (
    <div className={compact ? "" : "calc-sticky"}>
      <div className="hero-output" aria-live="polite">
        <div className="hero-output-head">
          <div className="row-between">
            <span className="hero-kicker">
              {hasBess ? "Recommended Solar + BESS design" : "Solar-only on-grid design"}
            </span>
            <div className="row-wrap">
              {running && <span className="badge">Updating…</span>}
              {v2 && <span className="badge badge-green">v2 · HDKR POA</span>}
            </div>
          </div>
          <div className="hero-value">
            {kwp.toFixed(1)} kW{hasBess ? ` + ${batKwh} kWh` : ""}
          </div>
          <div className="hero-sub">
            {panels} panels at {panelW} W{hasBess ? " · LFP BESS" : " · No battery backup"}
            {v2 ? ` · ${v2.strings.inverter.model} (${v2.strings.strings}×${v2.strings.perString}s)` : ""}
          </div>
        </div>

        {error && (
          <div style={{ padding: "16px 28px 0" }}>
            <div className="alert alert-error">{humanizeWarning(error)}</div>
          </div>
        )}

        <div className="hero-output-body">
          <RoofArrayCanvas kwp={kwp} panelW={panelW} />

          <div className="metric-stack">
            <div>
              <div className="metric-item-label">{hasBess ? "Solar + BESS net price" : "Net installed cost"}</div>
              <div className="metric-item-value">{v2 ? inr(netTotal) : "—"}</div>
              {v2 && inv && (
                <div className="metric-item-hint">
                  {hasBess
                    ? `${inr(solarNet)} solar + ${inr(bessGross)} LFP (18% GST)`
                    : `${inr(inv.gross)} incl. GST − subsidy`}
                </div>
              )}
            </div>

            <div>
              <div className="metric-item-label">Est. outage backup</div>
              <div className="metric-item-value">
                {hasBess && bh ? `~${bh.eveningPeakCritical} hrs` : "0 hrs"}
              </div>
              <div className="metric-item-hint">
                {hasBess && bh
                  ? `Mean ${bh.meanCritical}h · w/ 1.5T AC ${bh.withOneInverterAc}h`
                  : "On-grid stops during cuts"}
              </div>
            </div>

            <div>
              <div className="metric-item-label">Produces a year</div>
              <div className="metric-item-value">
                {v2 ? `${Math.round(v2.pv.yearKwh).toLocaleString("en-IN")} kWh` : "—"}
              </div>
              {v2 && (
                <div className="metric-item-hint">
                  {Math.round(v2.pv.yieldPerKwp)} kWh/kWp · PR {(v2.pv.pr * 100).toFixed(0)}%
                </div>
              )}
            </div>

            <div>
              <div className="metric-item-label">CO₂ / Mature trees (25 yr)</div>
              <div className="metric-item-value">
                {v2 ? `${v2.emissions.equivalentMatureTrees} trees` : "—"}
              </div>
              {v2 && (
                <div className="metric-item-hint">
                  {v2.emissions.co2Life25TonnesWa} tCO₂ · CEA {CONSTANTS_V2.emissions.ceaVintage.split(" ")[0]}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="assumptions-card">
          <div className="assumptions-title">What this assumes (v2 validated engine)</div>
          <ul>
            <li>
              Site-specific 1 kWp probe with Erbs + HDKR anisotropic POA, ASHRAE IAM, Faiman mount cooling, and 35,040 IST 15-min steps.
            </li>
            <li>
              Split GST (CBIC 9/2025-IT(Rate)): {Math.round(CONSTANTS_V2.gst.compositeEffective * 1000) / 10}% composite solar + {Math.round(CONSTANTS_V2.gst.batteryStandaloneRate * 100)}% HSN 8507 LFP BESS. Canonical pre-GST pricing prevents double-counting.
            </li>
            <li>
              PM Surya Ghar v2: solar PV only (Clause 5(k) DC basis) · JanSamarth cutoff <strong>{CONSTANTS_V2.scheme.janSamarthCutoffDate}</strong> · DBT lag <strong>{CONSTANTS_V2.scheme.dbtStatutoryDays}d statutory / ~{CONSTANTS_V2.scheme.dbtPracticalDays}d practical</strong>.
            </li>
            <li>
              ALMM List-I modules / List-II cells (Waaree reference catalog; SKU-level DCR &amp; Solis/Deye BIS CRS R# pending verification). CO₂ uses CEA {CONSTANTS_V2.emissions.ceaVintage.split(" ")[0]} ({CONSTANTS_V2.emissions.gridWeightedAvgKgPerKwh} kg/kWh; {CONSTANTS_V2.emissions.treeLife25YrKg} kg/tree over 25 yrs).
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
