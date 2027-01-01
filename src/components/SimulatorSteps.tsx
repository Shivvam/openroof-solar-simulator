"use client";
import React from "react";
import { CONSTANTS_V2, humanizeWarning, type DiscomPack, type Pincode, type RichSimulationV2Result } from "@india-solar/engine";
import { formatArchetypeLabel, getDiscomAnchorCity, getModuleInfo } from "../lib/dataSourcesV2.js";
import { UNIVERSAL_DISCOM_PACKS } from "../lib/v2DiscomRegistry.js";
import { AdvancedOptions } from "./AdvancedOptions.js";
import { NumericField, RangeField, SegmentedField } from "./ui/Controls.js";

const PRIMARY_WATTS = [400, 550, 600] as const;

export function PrimaryControls(props: {
  lookupMode: "PINCODE" | "DISCOM";
  setLookupMode: (v: "PINCODE" | "DISCOM") => void;
  pincode: string;
  setPincode: (v: string) => void;
  discomId: string;
  setDiscomId: (v: string) => void;
  manualDiscoms: DiscomPack[];
  pinObj: Pincode | null;
  packObj: DiscomPack | null;
  pinLoading: boolean;
  step1Gate: { ok: boolean; needsChoice: boolean; reason?: string };
  sizing: "FROM_BILL" | "KWP";
  setSizing: (v: "FROM_BILL" | "KWP") => void;
  monthlyKwh: number;
  setMonthlyKwh: (v: number) => void;
  setConsMode: (v: "BILL_BRACKET" | "PRESET" | "MONTHLY_KWH" | "METER_FILE") => void;
  kwp: number;
  setKwp: (v: number) => void;
  offsetPct: number;
  setOffsetPct: (v: number) => void;
  panelW: 400 | 540 | 550 | 600 | 610;
  setPanelW: (v: 400 | 540 | 550 | 600 | 610) => void;
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  setTopology: (v: "ON_GRID" | "HYBRID" | "OFF_GRID") => void;
  mode: "homeowner" | "epc";
  setMode: (v: "homeowner" | "epc") => void;
  phase: 1 | 3;
  setPhase: (v: 1 | 3) => void;
  sanctionedKw: number;
  setSanctionedKw: (v: number) => void;
  ac15t: number;
  setAc15t: (v: number) => void;
  ev4w: number;
  setEv4w: (v: number) => void;
  outageHrs: number;
  setOutageHrs: (v: number) => void;
  batKwh: number;
  setBatKwh: (v: number) => void;
  dcr: boolean;
  setDcr: (v: boolean) => void;
  finModel: "CAPEX" | "OPEX" | "BOTH";
  setFinModel: (v: "CAPEX" | "OPEX" | "BOTH") => void;
  epcCompany: string;
  setEpcCompany: (v: string) => void;
  consumerName: string;
  setConsumerName: (v: string) => void;
  epcPricePerW: number | undefined;
  setEpcPricePerW: (v: number | undefined) => void;
  telemetryOptIn: boolean;
  setTelemetryOptIn: (v: boolean) => void;
  meterInfo: string | null;
  onMeterUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onJumpToResults: () => void;
  v2?: RichSimulationV2Result | null;
  compact?: boolean;
}) {
  const { pinObj, packObj, step1Gate, lookupMode } = props;
  const sunHint = pinObj?.sunHours ? `${pinObj.sunHours} hrs/day` : "regional avg";
  const allWatts = CONSTANTS_V2.sizing.modulesW as readonly (400 | 540 | 550 | 600 | 610)[];
  const recRow = props.v2?.sweep.find((r) => r.kwh > 0 && r.backupHours.eveningPeakCritical >= props.outageHrs);
  const recKwh = props.outageHrs <= 0 ? 0 : (recRow?.kwh ?? CONSTANTS_V2.battery.LFP.packsKwh[1]);

  return (
    <div className="calc-controls">
      {props.sizing === "FROM_BILL" ? (
        <NumericField
          id="mkwh"
          label="Electricity used each month"
          hint="from the bill"
          value={props.monthlyKwh}
          suffix="kWh"
          min={50}
          max={5000}
          step={25}
          onChange={(v) => {
            props.setConsMode("MONTHLY_KWH");
            props.setMonthlyKwh(Math.max(0, Number(v) || 0));
          }}
        />
      ) : (
        <RangeField
          id="kwp"
          label="Target solar size"
          display={`${props.kwp.toFixed(1)} kWp`}
          value={props.kwp}
          min={1}
          max={15}
          step={0.5}
          onChange={props.setKwp}
        />
      )}

      <RangeField
        id="outage"
        label="Daily backup needed (outages)"
        display={`${props.outageHrs} hrs/day · suggests ${recKwh} kWh`}
        value={props.outageHrs}
        min={0}
        max={12}
        step={0.5}
        onChange={props.setOutageHrs}
      />

      <SegmentedField
        label="System architecture"
        options={[
          { value: "HYBRID" as const, label: "Solar + BESS" },
          { value: "OFF_GRID" as const, label: "Off-Grid BESS" },
          { value: "ON_GRID" as const, label: "On-Grid Only" },
        ]}
        value={props.topology}
        onChange={props.setTopology}
      />

      {props.topology !== "ON_GRID" && (
        <SegmentedField
          label="LFP battery pack"
          hint={props.batKwh === recKwh ? `${props.batKwh} kWh · Recommended` : `${props.batKwh} kWh`}
          options={CONSTANTS_V2.battery.LFP.packsKwh.map((v) => ({ value: v, label: `${v} kWh` }))}
          value={props.batKwh}
          onChange={props.setBatKwh}
          compact
        />
      )}

      <div className="ctrl">
        <div className="ctrl-head" style={{ marginBottom: 10 }}>
          <label className="ctrl-label" htmlFor={lookupMode === "PINCODE" ? "pin" : "discomSelect"}>
            Location &amp; utility
          </label>
          <span className="ctrl-value">
            {pinObj ? `${pinObj.city}, ${pinObj.state} · ${sunHint}` : props.pinLoading ? "Looking up…" : "India"}
          </span>
        </div>
        <div className="split-input-toggle">
          {lookupMode === "PINCODE" ? (
            <span className="input-box">
              <input
                id="pin"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit pincode"
                value={props.pincode}
                onChange={(e) => {
                  props.setPincode(e.target.value.replace(/\D/g, ""));
                  props.setDiscomId("");
                }}
              />
              <span className="input-suffix">PIN</span>
            </span>
          ) : (
            <span className="input-box">
              <select id="discomSelect" value={props.discomId} onChange={(e) => props.setDiscomId(e.target.value)}>
                <option value="">Select DISCOM…</option>
                {props.manualDiscoms.map((d) => {
                  const city = getDiscomAnchorCity(d.id);
                  return (
                    <option key={d.id} value={d.id}>
                      {d.id}{city ? ` — ${city}` : ""} ({d.state})
                    </option>
                  );
                })}
              </select>
            </span>
          )}
          <div className="seg seg-compact" style={{ width: "auto" }}>
            <button type="button" className={`seg-btn ${lookupMode === "PINCODE" ? "active" : ""}`}
              onClick={() => { props.setLookupMode("PINCODE"); props.setDiscomId(""); }}>PIN</button>
            <button type="button" className={`seg-btn ${lookupMode === "DISCOM" ? "active" : ""}`}
              onClick={() => { props.setLookupMode("DISCOM"); props.setDiscomId(""); }}>DISCOM</button>
          </div>
        </div>
        {lookupMode === "PINCODE" && pinObj?.needsChoice && (
          <div className="alert mt-1">
            <strong>Multiple DISCOMs serve {pinObj.pincode}.</strong> Choose yours:
            <div className="row-wrap mt-1">
              {pinObj.discomIds.map((id) => (
                <button key={id} type="button" className={`btn btn-sm ${props.discomId === id ? "btn-active" : ""}`}
                  onClick={() => props.setDiscomId(id)}>{id}</button>
              ))}
            </div>
          </div>
        )}
        {!props.pinLoading && lookupMode === "PINCODE" && !step1Gate.ok && !pinObj?.needsChoice && (
          <div className="alert alert-error mt-1 row-between">
            <span className="small">
              {step1Gate.reason === "DISCOM_TARIFF_UNAVAILABLE" && pinObj
                ? `${pinObj.city} is mapped to ${props.discomId || pinObj.defaultDiscom}, but complete residential tariff slabs are not yet available for this utility. Switch to another DISCOM or check back later.`
                : humanizeWarning(step1Gate.reason ?? "PINCODE_NOT_FOUND")}
            </span>
            <button type="button" className="btn btn-sm" onClick={() => { props.setLookupMode("DISCOM"); props.setDiscomId(""); }}>
              Use DISCOM
            </button>
          </div>
        )}
        {!props.pinLoading && packObj && step1Gate.ok && (() => {
          const u = UNIVERSAL_DISCOM_PACKS[packObj.id];
          if (!u) return null;
          return (
            <div className="small muted mt-1" style={{ display: "flex", flexWrap: "wrap", gap: "4px 8px", alignItems: "center" }}>
              <span className={`badge ${u.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>{u.meta.confidence}</span>
              <span><strong>{u.regulator}</strong> · {formatArchetypeLabel(u)} · {u.cycle.toLowerCase()}</span>
            </div>
          );
        })()}
      </div>

      <SegmentedField
        label="Panel size"
        hint={(() => {
          const mod = getModuleInfo(props.panelW);
          const tag = mod ? `${mod.brand} ${mod.model} · ALMM List-I / List-II` : undefined;
          return allWatts.includes(props.panelW) && !PRIMARY_WATTS.includes(props.panelW as 400 | 550 | 600)
            ? `Selected ${props.panelW} W${tag ? ` · ${tag}` : ""}`
            : tag;
        })()}
        options={PRIMARY_WATTS.map((w) => ({ value: w, label: `${w} W` }))}
        value={props.panelW as 400 | 550 | 600}
        onChange={(v) => props.setPanelW(v)}
      />

      <SegmentedField
        label="Mode"
        options={[
          { value: "homeowner" as const, label: "Residential" },
          { value: "epc" as const, label: "EPC Pro" },
        ]}
        value={props.mode}
        onChange={props.setMode}
      />

      {!props.compact && (
        <NumericField
          id="consumerName"
          label="Consumer name"
          hint="optional · shown on proposal · not stored on server"
          type="text"
          placeholder="e.g. Rajesh Sharma"
          maxLength={100}
          value={props.consumerName}
          onChange={props.setConsumerName}
        />
      )}

      {!props.compact && (
        <AdvancedOptions
          sizing={props.sizing} setSizing={props.setSizing}
          phase={props.phase} setPhase={props.setPhase}
          sanctionedKw={props.sanctionedKw} setSanctionedKw={props.setSanctionedKw}
          outageHrs={props.outageHrs} setOutageHrs={props.setOutageHrs}
          ac15t={props.ac15t} setAc15t={props.setAc15t}
          ev4w={props.ev4w} setEv4w={props.setEv4w}
          finModel={props.finModel} setFinModel={props.setFinModel}
          dcr={props.dcr} setDcr={props.setDcr}
          mode={props.mode} epcCompany={props.epcCompany} setEpcCompany={props.setEpcCompany}
          epcPricePerW={props.epcPricePerW} setEpcPricePerW={props.setEpcPricePerW}
          telemetryOptIn={props.telemetryOptIn} setTelemetryOptIn={props.setTelemetryOptIn}
          meterInfo={props.meterInfo} onMeterUpload={props.onMeterUpload}
          packObj={packObj}
        />
      )}

      {!props.compact && (
        <button
          type="button"
          className="btn btn-primary btn-cta btn-arrow"
          disabled={!step1Gate.ok}
          onClick={props.onJumpToResults}
        >
          See results &amp; live proposal PDF <span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  );
}
