"use client";
import React, { useState } from "react";
import type { InputRaw, RichSimulationResult } from "@india-solar/engine";
import { LossWaterfall, MonthlyGenChart, SeasonDayChart } from "./SeasonDayChart.js";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function ResultsDashboard({
  sim,
  input,
  onBack,
  epcMode,
  compact,
}: {
  sim: RichSimulationResult;
  input: InputRaw;
  onBack?: () => void;
  epcMode: boolean;
  compact?: boolean;
}) {
  const { output } = sim;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pdfState, setPdfState] = useState<{ loading: boolean; salesUrl?: string; engUrl?: string; err?: string }>({ loading: false });
  const [copied, setCopied] = useState(false);
  const [leadSent, setLeadSent] = useState<string | null>(null);

  async function generatePdfs() {
    setPdfState({ loading: true });
    try {
      const res = await fetch("/api/proposal/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setPdfState({ loading: false, salesUrl: json.signedUrl, engUrl: json.engineerSignedUrl });
    } catch (e) {
      setPdfState({ loading: false, err: e instanceof Error ? e.message : String(e) });
    }
  }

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
            <h2 style={{ margin: 0 }}>{output.layout.kwp} kWp Simulation Results</h2>
            <p className="small muted" style={{ margin: 0 }}>
              {output.layout.panels} × {output.layout.panelW} W | Inverter {output.layout.inverterKva} kVA |{" "}
              {output.layout.roofSqm.toFixed(1)} m² ({output.layout.roofSqft.toFixed(0)} sqft) |{" "}
              {sim.deemedApproved ? "Deemed feasible" : "Technical feasibility check needed"}
            </p>
          </div>
          <div className="row-wrap">
            <span className={`badge ${output.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>
              Data: {output.meta.confidence}
            </span>
            {onBack && <button type="button" className="btn btn-sm" onClick={onBack}>Edit Inputs</button>}
          </div>
        </div>

        <div className="flow-strip mt-2">
          <div className="kpi">
            <div className="kpi-label">Annual Generation</div>
            <div className="kpi-value">{output.generation.yearKwh.toLocaleString("en-IN")} kWh</div>
            <div className="kpi-sub">{output.generation.yieldPerKwp} kWh/kWp • PR {(output.generation.pr * 100).toFixed(0)}%</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">Net Payable</div>
            <div className="kpi-value">{inr(output.money.capex.net)}</div>
            <div className="kpi-sub">Gross {inr(output.money.invoice.gross)} − Subsidy {inr(output.money.capex.cfa + output.money.capex.topup)}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">Payback / IRR</div>
            <div className="kpi-value">{output.money.capex.paybackY ? `${output.money.capex.paybackY} yr` : "N/A"}</div>
            <div className="kpi-sub">IRR {output.money.capex.irrPct ?? "N/A"}% • ROI {output.money.capex.roiX ?? "N/A"}×</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">CO₂ / Trees (25 yr)</div>
            <div className="kpi-value">{output.generation.trees} trees</div>
            <div className="kpi-sub">{output.generation.co2t25} tCO₂ offset</div>
          </div>
        </div>

        {output.meta.warnings.length > 0 && (
          <div className="alert mt-2">
            <strong>Warnings:</strong> {output.meta.warnings.join(" • ")}
          </div>
        )}

        <div className="row-wrap mt-2">
          <button type="button" className="btn btn-primary" onClick={generatePdfs} disabled={pdfState.loading}>
            {pdfState.loading ? "Generating PDFs..." : "Generate Proposal PDFs"}
          </button>
          {pdfState.salesUrl && (
            <a className="btn btn-green" href={pdfState.salesUrl} target="_blank" rel="noreferrer">Download Sales PDF</a>
          )}
          {pdfState.engUrl && (
            <a className="btn" href={pdfState.engUrl} target="_blank" rel="noreferrer">Download Engineer PDF</a>
          )}
          <a className="btn" href={output.artifacts.whatsappUrl} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          <button type="button" className="btn" onClick={copyLink}>{copied ? "Copied!" : "Copy Scenario Link"}</button>
          <button type="button" className="btn" onClick={() => setDrawerOpen((v) => !v)}>
            {drawerOpen ? "Hide" : "Assumptions & Citation"}
          </button>
        </div>
        {pdfState.err && <div className="alert alert-error mt-1">PDF error: {pdfState.err}</div>}
        {drawerOpen && (
          <div className="card-muted mt-2 small">
            <div><strong>Tariff Ref:</strong> {output.meta.tariffRef} (vintage {output.meta.vintage})</div>
            <div><strong>Bill Baseline:</strong> {inr(sim.billBaseTotal)}/yr → <strong>With Solar:</strong> {inr(sim.billSolarTotal)}/yr</div>
            <div><strong>Disclaimer:</strong> {output.bom.disclaimer}</div>
          </div>
        )}
      </div>

      {!compact && <SeasonDayChart seasons={sim.seasons} />}

      {!compact && (
        <div className="grid-2">
          <MonthlyGenChart monthKwh={output.generation.monthKwh} />
          <LossWaterfall lossPct={output.generation.lossPct} />
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Invoice, 70:30 GST &amp; Subsidy</h3>
          <div className="table-wrap">
            <table>
              <tbody>
                <tr><td>Pre-GST System Cost</td><td className="num">{inr(output.money.invoice.preGst)}</td></tr>
                <tr><td>Equipment (70%) @ 5% GST</td><td className="num">{inr(output.money.invoice.gst5)}</td></tr>
                <tr><td>Services (30%) @ 18% GST</td><td className="num">{inr(output.money.invoice.gst18)}</td></tr>
                <tr><td>Total GST ({output.money.invoice.effectivePct.toFixed(2)}%)</td><td className="num">{inr(output.money.invoice.gst)}</td></tr>
                <tr><td>Net-Meter Fee (post-GST)</td><td className="num">{inr(output.money.invoice.meterFee)}</td></tr>
                <tr><td><strong>Gross Payable</strong></td><td className="num"><strong>{inr(output.money.invoice.gross)}</strong></td></tr>
                <tr><td>PM Surya Ghar CFA</td><td className="num">−{inr(output.money.capex.cfa)}</td></tr>
                <tr><td>State Top-Up</td><td className="num">−{inr(output.money.capex.topup)}</td></tr>
                <tr><td><strong>Net Cost (CAPEX)</strong></td><td className="num"><strong>{inr(output.money.capex.net)}</strong></td></tr>
              </tbody>
            </table>
          </div>
          {output.money.opex.enabled && (
            <p className="small muted mt-1">
              OPEX / PPA mode: CFA ₹0 • PPA ₹{output.money.opex.ppaRate}/kWh vs DISCOM ₹{output.money.opex.discomRate}/kWh •
              Year-1 saving {inr(output.money.opex.year1Saving)}
            </p>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Compare Two Setups (A vs B)</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th className="num">Setup A</th><th className="num">Setup B</th></tr></thead>
              <tbody>
                <tr><td>System Size</td><td className="num">{output.layout.kwp} kWp</td><td className="num">{sim.setupB.kwp} kWp</td></tr>
                <tr><td>Battery</td><td className="num">{output.money.battery.kwh} kWh</td><td className="num">{sim.setupB.kwh} kWh</td></tr>
                <tr><td>Topology</td><td className="num">{input.solar?.topology ?? "ON_GRID"}</td><td className="num">{sim.setupB.topology}</td></tr>
                <tr><td>Net CAPEX</td><td className="num">{inr(output.money.capex.net)}</td><td className="num">{inr(sim.setupB.netCapex)}</td></tr>
                <tr><td>Incremental Payback</td><td className="num" colSpan={2}>{sim.compare.incrementalPaybackY ? `${sim.compare.incrementalPaybackY.toFixed(1)} yrs` : "N/A"}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="small muted mt-1">
            25-yr NPV: <strong>{inr(output.money.capex.npv)}</strong> • Year-25 Cumulative:{" "}
            <strong>{inr(sim.yearlyCashflow[sim.yearlyCashflow.length - 1]?.cumulative ?? 0)}</strong>
          </p>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Which Battery Size Pays Off?</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pack (kWh)</th><th className="num">Add Cost</th><th className="num">Annual Save</th>
                <th className="num">Self-Suff %</th><th className="num">Cycles</th>
                <th>Bill Verdict</th><th>Outage Verdict</th>
              </tr>
            </thead>
            <tbody>
              {sim.batterySweep.map((r) => (
                <tr key={r.kwh}>
                  <td>{r.kwh === 0 ? "0 (On-Grid)" : r.kwh}</td>
                  <td className="num">{inr(r.addInr)}</td>
                  <td className="num">{inr(r.annualSaving)}</td>
                  <td className="num">{r.selfSufficiencyPct}%</td>
                  <td className="num">{r.cycles}</td>
                  <td><span className={`badge ${r.verdictBill === "YES" ? "badge-green" : r.verdictBill === "NO" ? "badge-red" : "badge-amber"}`}>{r.verdictBill}</span></td>
                  <td><span className={`badge ${r.verdictResilience === "YES" ? "badge-green" : r.verdictResilience === "NO" ? "badge-red" : "badge-amber"}`}>{r.verdictResilience}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {epcMode && output.money.epc && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>EPC Pro Split (50 / 12 / 25 / 13 + Contingency) &amp; Preliminary SLD</h3>
          <div className="grid-4 mb-1">
            <div className="kpi"><div className="kpi-label">Modules (50%)</div><div className="kpi-value">{inr(output.money.epc.modules)}</div></div>
            <div className="kpi"><div className="kpi-label">Inverters (12%)</div><div className="kpi-value">{inr(output.money.epc.inverters)}</div></div>
            <div className="kpi"><div className="kpi-label">Structure/Civil (25%)</div><div className="kpi-value">{inr(output.money.epc.structure)}</div></div>
            <div className="kpi"><div className="kpi-label">Margin + Contingency</div><div className="kpi-value">{inr(output.money.epc.margin + output.money.epc.contingency)}</div></div>
          </div>
          <p className="small muted">{output.bom.disclaimer}</p>
          <div className="table-wrap" dangerouslySetInnerHTML={{ __html: sim.sldSvg }} />
        </div>
      )}

      {!compact && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Local Installer Quote Matching (DPDP Privacy-First)</h3>
          <p className="small muted">
            Verified partner matching requires at least 3 active PM Surya Ghar vendors per city. No contact details are released until you explicitly select one installer.
          </p>
          <div className="alert">
            <strong>BLOCKED data:</strong> Live verified vendor directory for this pincode has &lt;3 Tier-1 confirmed partners.
            {leadSent ? ` Selected: ${leadSent}.` : " Contact details remain private."}
          </div>
          <div className="row-wrap mt-1">
            <button type="button" className="btn btn-sm" onClick={() => setLeadSent(null)} disabled={!leadSent}>
              Keep My Details Private
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
