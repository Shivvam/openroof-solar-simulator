"use client";
import React, { useState } from "react";
import { CONSTANTS_V2, humanizeTopology, humanizeWarnings, type InputRaw, type RichSimulationResult, type RichSimulationV2Result } from "@india-solar/engine";
import { DataSourcesPanel } from "./DataSourcesPanel.js";
import { PdfPreviewPanel } from "./PdfPreviewPanel.js";
import { LossWaterfall, MonthlyGenChart, SeasonDayChart } from "./SeasonDayChart.js";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function ResultsDashboard({
  sim,
  v2,
  input,
  onBack,
  epcMode,
  compact,
  pdfRefreshKey = 0,
}: {
  sim: RichSimulationResult;
  v2?: RichSimulationV2Result | null;
  input: InputRaw;
  onBack?: () => void;
  epcMode: boolean;
  compact?: boolean;
  pdfRefreshKey?: number;
}) {
  const { output } = sim;
  const [copied, setCopied] = useState(false);
  const activeWarnings = v2 ? Array.from(new Set([...v2.warnings])) : output.meta.warnings;
  const consumerName = input.epc?.customer?.trim();
  const inv2 = v2?.cashflow.invoice;
  const cf2 = v2?.cashflow;

  function copyLink() {
    const u = `${window.location.origin}/?s=${encodeURIComponent(output.artifacts.scenarioUrl.split("?s=")[1] ?? "")}`;
    navigator.clipboard?.writeText(u).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between">
          <div>
            <h2 style={{ margin: 0 }}>Results &amp; proposal PDF</h2>
            <p className="small muted" style={{ margin: "4px 0 0" }}>
              {consumerName ? <>Prepared for <strong>{consumerName}</strong> · </> : null}
              Bill baseline {inr(v2 ? v2.billBaseTotal : sim.billBaseTotal)}/yr → with solar {inr(v2 ? v2.billSolarBessTotal : sim.billSolarTotal)}/yr ·
              25-yr NPV {inr(cf2 ? cf2.npv : output.money.capex.npv)} · Payback {cf2?.paybackY ? `${cf2.paybackY.toFixed(1)} yrs` : (output.money.capex.paybackY ? `${output.money.capex.paybackY} yrs` : "N/A")}
            </p>
          </div>
          <div className="row-wrap">
            {onBack && <button type="button" className="btn btn-sm" onClick={onBack}>Edit inputs</button>}
            <a className="btn btn-sm" href={output.artifacts.whatsappUrl} target="_blank" rel="noreferrer">Share on WhatsApp</a>
            <button type="button" className="btn btn-sm" onClick={copyLink}>{copied ? "Link copied" : "Copy link"}</button>
          </div>
        </div>

        {activeWarnings.length > 0 && (
          <div className="alert mt-2">
            <strong>Important notes:</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
              {humanizeWarnings(activeWarnings).map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <PdfPreviewPanel
        input={input}
        kwp={output.layout.kwp}
        batKwh={output.money.battery.kwh}
        topology={input.solar?.topology ?? "HYBRID"}
        refreshKey={pdfRefreshKey}
      />

      {!compact && <SeasonDayChart seasons={sim.seasons} />}

      {!compact && (
        <div className="grid-2">
          <MonthlyGenChart monthKwh={output.generation.monthKwh} />
          <LossWaterfall lossPct={output.generation.lossPct} />
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Invoice, split GST &amp; subsidy (v2)</h3>
          <div className="table-wrap">
            <table>
              <tbody>
                <tr><td>Solar PV + inverter (pre-GST)</td><td className="num">{inr(inv2 ? inv2.pvBasePreGst + inv2.invDeltaPreGst + inv2.structAddPreGst : output.money.invoice.preGst)}</td></tr>
                {(inv2 ? inv2.bessPreGst > 0 : output.money.battery.included) && (
                  <tr><td>LFP BESS pack (pre-GST)</td><td className="num">{inr(inv2 ? inv2.bessPreGst : output.money.battery.addInr)}</td></tr>
                )}
                <tr><td>Solar GST ({Math.round(CONSTANTS_V2.gst.compositeEffective * 1000) / 10}% composite)</td><td className="num">{inr(inv2 ? inv2.gstSolar : output.money.invoice.gst)}</td></tr>
                {inv2 && inv2.gstBess > 0 && (
                  <tr><td>BESS GST ({Math.round(CONSTANTS_V2.gst.batteryStandaloneRate * 100)}% HSN 8507)</td><td className="num">{inr(inv2.gstBess)}</td></tr>
                )}
                <tr><td>Net-meter fees (post-GST)</td><td className="num">{inr(inv2 ? inv2.meterTotal : output.money.invoice.meterFee)}</td></tr>
                <tr><td><strong>Gross payable</strong></td><td className="num"><strong>{inr(inv2 ? inv2.gross : output.money.invoice.gross)}</strong></td></tr>
                <tr><td>PM Surya Ghar Subsidy (solar only)</td><td className="num">−{inr(cf2 ? cf2.subsidy.cfa : output.money.capex.cfa)}</td></tr>
                <tr><td>State top-up</td><td className="num">−{inr(cf2 ? cf2.subsidy.topup : output.money.capex.topup)}</td></tr>
                <tr><td><strong>Net cost (CAPEX)</strong></td><td className="num"><strong>{inr(cf2 ? cf2.netCapex : output.money.capex.net)}</strong></td></tr>
              </tbody>
            </table>
          </div>
          {cf2 && (
            <p className="small muted mt-1">
              Lifecycle: AMC O&amp;M {inr(cf2.omY1Inr)}/yr ({CONSTANTS_V2.lifecycle.omEscPct}% esc.) · Inverter swap Yr {CONSTANTS_V2.lifecycle.invReplYr}
              {cf2.bessLifeYrs ? ` · BESS life ~${cf2.bessLifeYrs} yrs` : ""}
            </p>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Compare two setups (A vs B)</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th className="num">Setup A</th><th className="num">Setup B</th></tr></thead>
              <tbody>
                <tr><td>System size</td><td className="num">{output.layout.kwp} kWp</td><td className="num">{sim.setupB.kwp} kWp</td></tr>
                <tr><td>Battery (BESS)</td><td className="num">{output.money.battery.kwh} kWh</td><td className="num">{sim.setupB.kwh} kWh</td></tr>
                <tr><td>Topology</td><td className="num">{humanizeTopology(input.solar?.topology ?? "HYBRID")}</td><td className="num">{humanizeTopology(sim.setupB.topology)}</td></tr>
                <tr><td>Net CAPEX</td><td className="num">{inr(output.money.capex.net)}</td><td className="num">{inr(sim.setupB.netCapex)}</td></tr>
                <tr><td>Incremental payback</td><td className="num" colSpan={2}>{sim.compare.incrementalPaybackY ? `${sim.compare.incrementalPaybackY.toFixed(1)} yrs` : "N/A"}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="small muted mt-1">
            Year-25 cumulative saving: <strong>{inr(sim.yearlyCashflow[sim.yearlyCashflow.length - 1]?.cumulative ?? 0)}</strong>
          </p>
        </div>
      </div>

      {epcMode && output.money.epc && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>EPC cost split (50 / 12 / 25 / 13) &amp; preliminary SLD</h3>
          <div className="grid-4 mb-1">
            <div className="kpi"><div className="kpi-label">Modules (50%)</div><div className="kpi-value">{inr(output.money.epc.modules)}</div></div>
            <div className="kpi"><div className="kpi-label">Inverters (12%)</div><div className="kpi-value">{inr(output.money.epc.inverters)}</div></div>
            <div className="kpi"><div className="kpi-label">Structure / Civil (25%)</div><div className="kpi-value">{inr(output.money.epc.structure)}</div></div>
            <div className="kpi"><div className="kpi-label">Margin + Contingency</div><div className="kpi-value">{inr(output.money.epc.margin + output.money.epc.contingency)}</div></div>
          </div>
          <p className="small muted">{output.bom.disclaimer}</p>
          <div className="table-wrap" dangerouslySetInnerHTML={{ __html: sim.sldSvg }} />
        </div>
      )}

      <DataSourcesPanel
        discomId={input.location.discomId}
        stateCode={input.location.state}
        panelW={input.solar?.panelW ?? 550}
        inverterKva={output.layout.inverterKva}
        topology={input.solar?.topology ?? "HYBRID"}
        batKwh={output.money.battery.kwh}
      />
    </div>
  );
}
