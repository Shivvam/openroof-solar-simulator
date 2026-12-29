"use client";
import React from "react";
import type { DiscomPack, Pincode, RichSimulationResult } from "@india-solar/engine";
import { RoofArrayCanvas } from "./RoofArrayCanvas.js";

const BILL_BRACKETS = [
  { id: "LT1500", label: "< ₹1,500" },
  { id: "1500_2500", label: "₹1.5k–2.5k" },
  { id: "2500_4000", label: "₹2.5k–4k" },
  { id: "4000_8000", label: "₹4k–8k" },
  { id: "GT8000", label: "> ₹8,000" },
] as const;

const PANEL_WATTS = [400, 540, 550, 600, 610] as const;

export function Step1Location(props: {
  pincode: string;
  setPincode: (v: string) => void;
  phase: 1 | 3;
  setPhase: (v: 1 | 3) => void;
  sanctionedKw: number;
  setSanctionedKw: (v: number) => void;
  discomId: string;
  setDiscomId: (v: string) => void;
  pinObj: Pincode | null;
  packObj: DiscomPack | null;
  step1Gate: { ok: boolean; needsChoice: boolean; reason?: string };
  onNext: () => void;
}) {
  const { pinObj, packObj, step1Gate } = props;
  return (
    <div className="card stack">
      <div className="grid-3">
        <div className="field">
          <label htmlFor="pin">6-Digit Pincode (bundled: 462016, 110099)</label>
          <input id="pin" type="text" maxLength={6} value={props.pincode}
            onChange={(e) => { props.setPincode(e.target.value.replace(/\D/g, "")); props.setDiscomId(""); }} />
        </div>
        <div className="field">
          <label htmlFor="phase">Connection Phase</label>
          <select id="phase" value={props.phase} onChange={(e) => props.setPhase(Number(e.target.value) as 1 | 3)}>
            <option value={1}>1-Phase</option><option value={3}>3-Phase</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="skw">Sanctioned Load (kW)</label>
          <input id="skw" type="number" min={0.5} max={500} step={0.5} value={props.sanctionedKw}
            onChange={(e) => props.setSanctionedKw(Number(e.target.value))} />
        </div>
      </div>
      {pinObj && (
        <div className="card-muted small">
          <strong>{pinObj.city}, {pinObj.state}</strong> • Sun hours: {pinObj.sunHours} h/day • Deemed limit: {pinObj.deemedKw} kW • Meter fee: ₹{pinObj.meterFee.p1}/₹{pinObj.meterFee.p3}
        </div>
      )}
      {pinObj?.needsChoice && (
        <div className="alert">
          <strong>Multiple DISCOMs serve {pinObj.pincode}.</strong> Choose your utility to continue:
          <div className="row-wrap mt-1">
            {pinObj.discomIds.map((id) => (
              <button key={id} type="button" className={`btn btn-sm ${props.discomId === id ? "btn-active" : ""}`}
                onClick={() => props.setDiscomId(id)}>{id}</button>
            ))}
          </div>
        </div>
      )}
      {!step1Gate.ok && !pinObj?.needsChoice && (
        <div className="alert alert-error">Pincode not found in bundled fixture dataset ({step1Gate.reason}). Try 462016 (Bhopal) or 110099 (Delhi dual-DISCOM).</div>
      )}
      <div className="row-between">
        <span className="small muted">Tariff confidence: {packObj?.meta?.confidence ?? "—"}</span>
        <button type="button" className="btn btn-primary" disabled={!step1Gate.ok} onClick={props.onNext}>Next: Bill &amp; Outages →</button>
      </div>
    </div>
  );
}

export function Step2Bill(props: {
  consMode: "BILL_BRACKET" | "PRESET" | "MONTHLY_KWH" | "METER_FILE";
  setConsMode: (v: "BILL_BRACKET" | "PRESET" | "MONTHLY_KWH" | "METER_FILE") => void;
  bracket: "LT1500" | "1500_2500" | "2500_4000" | "4000_8000" | "GT8000";
  setBracket: (v: "LT1500" | "1500_2500" | "2500_4000" | "4000_8000" | "GT8000") => void;
  monthlyKwh: number;
  setMonthlyKwh: (v: number) => void;
  ac15t: number;
  setAc15t: (v: number) => void;
  ev4w: number;
  setEv4w: (v: number) => void;
  outageHrs: number;
  setOutageHrs: (v: number) => void;
  telemetryOptIn: boolean;
  setTelemetryOptIn: (v: boolean) => void;
  meterInfo: string | null;
  onMeterUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="card stack">
      <div className="row-wrap">
        {BILL_BRACKETS.map((b) => (
          <button key={b.id} type="button"
            className={`btn btn-sm ${props.consMode === "BILL_BRACKET" && props.bracket === b.id ? "btn-active" : ""}`}
            onClick={() => { props.setConsMode("BILL_BRACKET"); props.setBracket(b.id); }}>{b.label}</button>
        ))}
      </div>
      <div className="grid-3">
        <div className="field">
          <label htmlFor="mkwh">Exact Monthly kWh ({props.monthlyKwh})</label>
          <input id="mkwh" type="range" min={100} max={2000} step={25} value={props.monthlyKwh}
            onChange={(e) => { props.setConsMode("MONTHLY_KWH"); props.setMonthlyKwh(Number(e.target.value)); }} />
        </div>
        <div className="field">
          <label htmlFor="acs">1.5 Ton ACs ({props.ac15t}) / EV Cars ({props.ev4w})</label>
          <div className="row-wrap">
            <input id="acs" type="number" min={0} max={15} value={props.ac15t}
              onChange={(e) => props.setAc15t(Number(e.target.value))} style={{ width: 72 }} />
            <input aria-label="EV 4W count" type="number" min={0} max={5} value={props.ev4w}
              onChange={(e) => props.setEv4w(Number(e.target.value))} style={{ width: 72 }} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="outage">Daily Outages ({props.outageHrs} hrs/day)</label>
          <input id="outage" type="range" min={0} max={12} step={0.5} value={props.outageHrs}
            onChange={(e) => props.setOutageHrs(Number(e.target.value))} />
        </div>
      </div>
      <div className="card-muted stack" style={{ gap: 6 }}>
        <label className="small"><strong>Optional Smart-Meter CSV / Green Button XML</strong> (parsed locally in browser — DPDP safe)</label>
        <input type="file" accept=".csv,.xml,.txt" onChange={props.onMeterUpload} />
        <label className="small row-wrap">
          <input type="checkbox" checked={props.telemetryOptIn} onChange={(e) => props.setTelemetryOptIn(e.target.checked)} />
          Opt in to send anonymized normalized shape (dates &amp; IDs stripped)
        </label>
        {props.meterInfo && <span className="small muted">{props.meterInfo}</span>}
      </div>
      <div className="row-between">
        <button type="button" className="btn" onClick={props.onBack}>← Back</button>
        <button type="button" className="btn btn-primary" onClick={props.onNext}>Next: Roof &amp; Subsidy →</button>
      </div>
    </div>
  );
}

export function Step3Roof(props: {
  sizing: "FROM_BILL" | "KWP";
  setSizing: (v: "FROM_BILL" | "KWP") => void;
  panelW: 400 | 540 | 550 | 600 | 610;
  setPanelW: (v: 400 | 540 | 550 | 600 | 610) => void;
  offsetPct: number;
  setOffsetPct: (v: number) => void;
  kwp: number;
  setKwp: (v: number) => void;
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  setTopology: (v: "ON_GRID" | "HYBRID" | "OFF_GRID") => void;
  finModel: "CAPEX" | "OPEX" | "BOTH";
  setFinModel: (v: "CAPEX" | "OPEX" | "BOTH") => void;
  batKwh: number;
  setBatKwh: (v: number) => void;
  dcr: boolean;
  setDcr: (v: boolean) => void;
  mode: "homeowner" | "epc";
  epcCompany: string;
  setEpcCompany: (v: string) => void;
  epcPricePerW: number | undefined;
  setEpcPricePerW: (v: number | undefined) => void;
  result: RichSimulationResult | null;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="card stack">
      <div className="grid-2">
        <div className="stack">
          <div className="grid-2">
            <div className="field">
              <label htmlFor="sizing">Sizing Mode</label>
              <select id="sizing" value={props.sizing} onChange={(e) => props.setSizing(e.target.value as "FROM_BILL" | "KWP")}>
                <option value="FROM_BILL">From Monthly Bill</option><option value="KWP">Fixed kWp</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pw">Panel Wattage</label>
              <select id="pw" value={props.panelW} onChange={(e) => props.setPanelW(Number(e.target.value) as 400 | 540 | 550 | 600 | 610)}>
                {PANEL_WATTS.map((w) => <option key={w} value={w}>{w} W</option>)}
              </select>
            </div>
          </div>
          {props.sizing === "FROM_BILL" ? (
            <div className="field">
              <label htmlFor="off">Bill Offset ({props.offsetPct}%)</label>
              <input id="off" type="range" min={20} max={120} step={5} value={props.offsetPct} onChange={(e) => props.setOffsetPct(Number(e.target.value))} />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="kwp">System Size ({props.kwp} kWp)</label>
              <input id="kwp" type="range" min={1} max={15} step={0.5} value={props.kwp} onChange={(e) => props.setKwp(Number(e.target.value))} />
            </div>
          )}
          <div className="grid-2">
            <div className="field">
              <label htmlFor="topo">Topology</label>
              <select id="topo" value={props.topology} onChange={(e) => props.setTopology(e.target.value as "ON_GRID" | "HYBRID" | "OFF_GRID")}>
                <option value="ON_GRID">On-Grid (Net Meter)</option><option value="HYBRID">Hybrid + Battery</option><option value="OFF_GRID">Off-Grid</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="fin">Financing Model</label>
              <select id="fin" value={props.finModel} onChange={(e) => props.setFinModel(e.target.value as "CAPEX" | "OPEX" | "BOTH")}>
                <option value="CAPEX">CAPEX</option><option value="OPEX">OPEX / PPA</option><option value="BOTH">Compare Both</option>
              </select>
            </div>
          </div>
          {props.topology !== "ON_GRID" && (
            <div className="field">
              <label htmlFor="bat">LFP Battery Size ({props.batKwh} kWh)</label>
              <select id="bat" value={props.batKwh} onChange={(e) => props.setBatKwh(Number(e.target.value))}>
                {[2.56, 5.12, 10.24, 15.36].map((v) => <option key={v} value={v}>{v} kWh LFP</option>)}
              </select>
            </div>
          )}
          <label className="small row-wrap">
            <input type="checkbox" checked={props.dcr} onChange={(e) => props.setDcr(e.target.checked)} />
            DCR + ALMM Modules (required for PM Surya Ghar CFA)
          </label>
          {props.mode === "epc" && (
            <div className="grid-2 card-muted">
              <div className="field"><label htmlFor="epcCo">Company Brand</label><input id="epcCo" type="text" placeholder="Your EPC Name" value={props.epcCompany} onChange={(e) => props.setEpcCompany(e.target.value)} /></div>
              <div className="field"><label htmlFor="epcPw">Quote ₹/W (optional)</label><input id="epcPw" type="number" min={25} max={120} value={props.epcPricePerW ?? ""} onChange={(e) => props.setEpcPricePerW(e.target.value ? Number(e.target.value) : undefined)} /></div>
            </div>
          )}
        </div>
        <div className="card-muted">
          <div className="small muted mb-1">Live Panel Array (+35% walkway margin)</div>
          <RoofArrayCanvas kwp={props.result?.output.layout.kwp ?? props.kwp} panelW={props.panelW} />
          {props.result && (
            <p className="small muted mt-1">
              {props.result.output.layout.panels} panels • {props.result.output.layout.roofSqm.toFixed(1)} m² ({props.result.output.layout.roofSqft.toFixed(0)} sqft) • {props.result.output.layout.rows}×{props.result.output.layout.cols}
            </p>
          )}
        </div>
      </div>
      <div className="row-between">
        <button type="button" className="btn" onClick={props.onBack}>← Back</button>
        <button type="button" className="btn btn-primary" onClick={props.onNext}>View Results &amp; PDF →</button>
      </div>
    </div>
  );
}
