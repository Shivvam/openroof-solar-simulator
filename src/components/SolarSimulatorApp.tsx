"use client";
import React, { useEffect, useState } from "react";
import { decodeInputFromUrl, type DiscomPack, type InputRaw, type Pincode } from "@india-solar/engine";
import { lookupDiscom, lookupPincode } from "../lib/fixtures.js";
import { parseMeterFileLocally } from "../lib/meterParser.js";
import { canAdvanceFromStep1 } from "../lib/simulatorFlow.js";
import { useIndiaSimulator } from "../lib/useIndiaSimulator.js";
import { ResultsDashboard } from "./ResultsDashboard.js";
import { Step1Location, Step2Bill, Step3Roof } from "./SimulatorSteps.js";

export function SolarSimulatorApp({
  initialPincode = "462016",
  initialDiscomId,
  initialMode = "homeowner",
  initialKwp,
  compact = false,
}: {
  initialPincode?: string;
  initialDiscomId?: string;
  initialMode?: "homeowner" | "epc";
  initialKwp?: number;
  compact?: boolean;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(compact ? 4 : 1);
  const [mode, setMode] = useState<"homeowner" | "epc">(initialMode);
  const [pincode, setPincode] = useState(initialPincode);
  const [discomId, setDiscomId] = useState<string>(initialDiscomId ?? "");
  const [phase, setPhase] = useState<1 | 3>(1);
  const [sanctionedKw, setSanctionedKw] = useState(3);

  const [consMode, setConsMode] = useState<"BILL_BRACKET" | "PRESET" | "MONTHLY_KWH" | "METER_FILE">("BILL_BRACKET");
  const [bracket, setBracket] = useState<"LT1500" | "1500_2500" | "2500_4000" | "4000_8000" | "GT8000">("2500_4000");
  const [monthlyKwh, setMonthlyKwh] = useState(350);
  const [ac15t, setAc15t] = useState(1);
  const [ev4w, setEv4w] = useState(0);
  const [outageHrs, setOutageHrs] = useState(1);
  const [intervalData, setIntervalData] = useState<number[] | undefined>(undefined);
  const [meterInfo, setMeterInfo] = useState<string | null>(null);
  const [telemetryOptIn, setTelemetryOptIn] = useState(false);

  const [sizing, setSizing] = useState<"FROM_BILL" | "KWP">(initialKwp ? "KWP" : "FROM_BILL");
  const [kwp, setKwp] = useState(initialKwp ?? 3);
  const [offsetPct, setOffsetPct] = useState(100);
  const [panelW, setPanelW] = useState<400 | 540 | 550 | 600 | 610>(550);
  const [topology, setTopology] = useState<"ON_GRID" | "HYBRID" | "OFF_GRID">("ON_GRID");
  const [dcr, setDcr] = useState(true);
  const [batKwh, setBatKwh] = useState(5.12);
  const [finModel, setFinModel] = useState<"CAPEX" | "OPEX" | "BOTH">("CAPEX");
  const [epcCompany, setEpcCompany] = useState("");
  const [epcPricePerW, setEpcPricePerW] = useState<number | undefined>(undefined);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("s");
    if (!token) return;
    try {
      const dec = decodeInputFromUrl(token);
      setPincode(dec.location.pincode);
      setDiscomId(dec.location.discomId);
      setPhase(dec.connection.phase);
      setPanelW(dec.solar.panelW);
      setTopology(dec.solar.topology);
      setDcr(dec.solar.dcr);
      setFinModel(dec.finance.model);
      if (dec.solar.sizing === "KWP" && dec.solar.kwp) { setSizing("KWP"); setKwp(dec.solar.kwp); }
      setStep(4);
    } catch {
      // Ignore malformed scenario links
    }
  }, []);

  const pinObj: Pincode | null = lookupPincode(pincode);
  const resolvedDiscomId = discomId || (pinObj && !pinObj.needsChoice ? pinObj.defaultDiscom : "");
  const packObj: DiscomPack | null = resolvedDiscomId ? lookupDiscom(resolvedDiscomId) : null;
  const step1Gate = canAdvanceFromStep1(pincode, resolvedDiscomId || undefined);

  const rawInput: InputRaw = {
    persona: mode === "epc" ? "EPC_PRO" : "HOMEOWNER",
    asOf: "2027-01-15",
    location: {
      pincode: pinObj?.pincode ?? "462016",
      state: pinObj?.state ?? "MP",
      city: pinObj?.city ?? "Bhopal",
      discomId: packObj?.id ?? "MPMKVVCL",
    },
    connection: { category: "DOMESTIC", phase, sanctionedKw, ownership: "OWNER", smartMeter: false },
    consumption: {
      mode: consMode === "METER_FILE" && !intervalData ? "MONTHLY_KWH" : consMode,
      bracket,
      monthlyKwh,
      interval: consMode === "METER_FILE" ? intervalData : undefined,
      appliances: { ac15t, ev4w },
      outage: { hoursPerDay: outageHrs },
    },
    solar: { sizing, offsetPct, kwp, panelW, topology, dcr, almm: true },
    battery: { chemistry: "LFP", kwh: topology === "ON_GRID" ? 0 : batKwh, sweep: true },
    finance: { model: finModel },
    epc: mode === "epc" ? { company: epcCompany || undefined, pricePerW: epcPricePerW } : undefined,
  };

  const sim = useIndiaSimulator(rawInput, packObj, pinObj, Boolean(pinObj && packObj));

  async function onMeterUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = parseMeterFileLocally(await file.text(), file.name);
    if (!res.ok) { setMeterInfo(res.error ?? "Parse failed"); return; }
    setIntervalData(res.intervals);
    setConsMode("METER_FILE");
    setMeterInfo(`Parsed locally (${res.sourceFormat}, ${res.originalCount} rows). Nothing uploaded.`);
    if (telemetryOptIn) {
      fetch("/api/telemetry/calibrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optIn: true, intervals: res.intervals.slice(0, 96) }),
      }).catch(() => {});
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div className="row-wrap">
          <button type="button" className={`btn btn-sm ${mode === "homeowner" ? "btn-active" : ""}`} onClick={() => setMode("homeowner")}>Homeowner Mode</button>
          <button type="button" className={`btn btn-sm ${mode === "epc" ? "btn-active" : ""}`} onClick={() => setMode("epc")}>EPC Pro / White-Label</button>
        </div>
        {sim.running && <span className="badge badge-blue">Calculating…</span>}
      </div>

      {!compact && (
        <div className="stepper" role="tablist" aria-label="Simulator steps">
          {[[1, "Step 1", "Location & DISCOM"], [2, "Step 2", "Bill & Outages"], [3, "Step 3", "Roof & Subsidy"], [4, "Step 4", "Results & PDF"]].map(([n, k, label]) => (
            <button key={n} type="button" role="tab" aria-selected={step === n}
              className={`step-btn ${step === n ? "active" : ""}`}
              onClick={() => (Number(n) > 1 && !step1Gate.ok ? undefined : setStep(n as 1 | 2 | 3 | 4))}>
              <strong>{k}</strong>{label}
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <Step1Location pincode={pincode} setPincode={setPincode} phase={phase} setPhase={setPhase}
          sanctionedKw={sanctionedKw} setSanctionedKw={setSanctionedKw} discomId={discomId} setDiscomId={setDiscomId}
          pinObj={pinObj} packObj={packObj} step1Gate={step1Gate} onNext={() => setStep(2)} />
      )}
      {step === 2 && (
        <Step2Bill consMode={consMode} setConsMode={setConsMode} bracket={bracket} setBracket={setBracket}
          monthlyKwh={monthlyKwh} setMonthlyKwh={setMonthlyKwh} ac15t={ac15t} setAc15t={setAc15t}
          ev4w={ev4w} setEv4w={setEv4w} outageHrs={outageHrs} setOutageHrs={setOutageHrs}
          telemetryOptIn={telemetryOptIn} setTelemetryOptIn={setTelemetryOptIn} meterInfo={meterInfo}
          onMeterUpload={onMeterUpload} onBack={() => setStep(1)} onNext={() => setStep(3)} />
      )}
      {step === 3 && (
        <Step3Roof sizing={sizing} setSizing={setSizing} panelW={panelW} setPanelW={setPanelW}
          offsetPct={offsetPct} setOffsetPct={setOffsetPct} kwp={kwp} setKwp={setKwp}
          topology={topology} setTopology={setTopology} finModel={finModel} setFinModel={setFinModel}
          batKwh={batKwh} setBatKwh={setBatKwh} dcr={dcr} setDcr={setDcr} mode={mode}
          epcCompany={epcCompany} setEpcCompany={setEpcCompany} epcPricePerW={epcPricePerW}
          setEpcPricePerW={setEpcPricePerW} result={sim.result} onBack={() => setStep(2)} onNext={() => setStep(4)} />
      )}
      {step === 4 && (
        sim.error ? <div className="alert alert-error">{sim.error}</div>
          : sim.result ? <ResultsDashboard sim={sim.result} input={rawInput} onBack={compact ? undefined : () => setStep(3)} epcMode={mode === "epc"} compact={compact} />
            : <div className="card">Running 35,040-step physics simulation…</div>
      )}
    </div>
  );
}
