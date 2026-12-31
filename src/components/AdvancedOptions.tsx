"use client";
import React from "react";
import type { DiscomPack } from "@india-solar/engine";
import { NumericField, SegmentedField } from "./ui/Controls.js";

export function AdvancedOptions(props: {
  sizing: "FROM_BILL" | "KWP";
  setSizing: (v: "FROM_BILL" | "KWP") => void;
  phase: 1 | 3;
  setPhase: (v: 1 | 3) => void;
  sanctionedKw: number;
  setSanctionedKw: (v: number) => void;
  outageHrs?: number;
  setOutageHrs?: (v: number) => void;
  ac15t: number;
  setAc15t: (v: number) => void;
  ev4w: number;
  setEv4w: (v: number) => void;
  finModel: "CAPEX" | "OPEX" | "BOTH";
  setFinModel: (v: "CAPEX" | "OPEX" | "BOTH") => void;
  dcr: boolean;
  setDcr: (v: boolean) => void;
  mode: "homeowner" | "epc";
  epcCompany: string;
  setEpcCompany: (v: string) => void;
  epcPricePerW: number | undefined;
  setEpcPricePerW: (v: number | undefined) => void;
  telemetryOptIn: boolean;
  setTelemetryOptIn: (v: boolean) => void;
  meterInfo: string | null;
  onMeterUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  packObj: DiscomPack | null;
}) {
  return (
    <details className="details-panel">
      <summary>
        <span>More options (sizing, phase, meter file, financing)</span>
        <span className="muted">+</span>
      </summary>
      <div className="details-body">
        <SegmentedField
          label="Sizing mode"
          options={[
            { value: "FROM_BILL" as const, label: "From bill" },
            { value: "KWP" as const, label: "Fixed kWp" },
          ]}
          value={props.sizing}
          onChange={props.setSizing}
          compact
        />
        <SegmentedField
          label="Connection phase"
          options={[
            { value: 1 as const, label: "1-Phase" },
            { value: 3 as const, label: "3-Phase" },
          ]}
          value={props.phase}
          onChange={props.setPhase}
          compact
        />
        <NumericField id="skw" label="Sanctioned load" value={props.sanctionedKw} suffix="kW" min={0.5} max={500} step={0.5}
          onChange={(v) => props.setSanctionedKw(Math.max(0.5, Number(v) || 1))} />
        <div className="grid-2">
          <NumericField id="acs" label="1.5T ACs" value={props.ac15t} min={0} max={15}
            onChange={(v) => props.setAc15t(Math.max(0, Number(v) || 0))} />
          <NumericField id="ev4w" label="EV cars" value={props.ev4w} min={0} max={5}
            onChange={(v) => props.setEv4w(Math.max(0, Number(v) || 0))} />
        </div>
        <SegmentedField
          label="Financing model"
          options={[
            { value: "CAPEX" as const, label: "CAPEX" },
            { value: "OPEX" as const, label: "OPEX" },
            { value: "BOTH" as const, label: "Both" },
          ]}
          value={props.finModel}
          onChange={props.setFinModel}
          compact
        />
        <label className="small row-wrap" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={props.dcr} onChange={(e) => props.setDcr(e.target.checked)} />
          DCR + ALMM modules (required for PM Surya Ghar Subsidy)
        </label>
        {props.mode === "epc" && (
          <div className="grid-2">
            <NumericField id="epcCo" label="Brand name" type="text" placeholder="Your EPC" value={props.epcCompany}
              onChange={props.setEpcCompany} />
            <NumericField id="epcPw" label="Quote ₹/W" value={props.epcPricePerW ?? ""} min={25} max={120} suffix="₹/W"
              onChange={(v) => props.setEpcPricePerW(v ? Number(v) : undefined)} />
          </div>
        )}
        <div className="ctrl">
          <div className="ctrl-label small mb-1">Optional smart-meter CSV / XML (local only)</div>
          <input type="file" accept=".csv,.xml,.txt" onChange={props.onMeterUpload} style={{ fontSize: "0.82rem" }} />
          <label className="small row-wrap mt-1 muted" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={props.telemetryOptIn} onChange={(e) => props.setTelemetryOptIn(e.target.checked)} />
            Opt in to anonymized shape only (no dates/IDs)
          </label>
          {props.meterInfo && <div className="small muted mt-1">{props.meterInfo}</div>}
        </div>
        {props.packObj && (
          <div className="small muted">
            Active DISCOM: <strong>{props.packObj.id}</strong> ({props.packObj.regulator}) · {props.packObj.meta?.confidence ?? "LOW"} confidence
          </div>
        )}
      </div>
    </details>
  );
}
