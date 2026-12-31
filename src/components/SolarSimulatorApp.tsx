"use client";
import React, { useEffect, useState } from "react";
import { decodeInputFromUrl, type DiscomPack, type InputRaw, type Pincode } from "@india-solar/engine";
import { buildDefaultLocationForDiscom, hasCompleteDiscomTariff, listSimulatableDiscoms, lookupDiscom, lookupPincode } from "../lib/fixtures.js";
import { parseMeterFileLocally } from "../lib/meterParser.js";
import { canAdvanceFromStep1 } from "../lib/simulatorFlow.js";
import { useIndiaSimulator } from "../lib/useIndiaSimulator.js";
import { useV2Preview } from "../lib/useV2Preview.js";
import { BessSuggestions } from "./BessSuggestions.js";
import { CalculatorOutput } from "./CalculatorOutput.js";
import { ResultsDashboard } from "./ResultsDashboard.js";
import { PrimaryControls } from "./SimulatorSteps.js";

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
  const [mode, setMode] = useState<"homeowner" | "epc">(initialMode);
  const [lookupMode, setLookupMode] = useState<"PINCODE" | "DISCOM">("PINCODE");
  const [pincode, setPincode] = useState(initialPincode);
  const [discomId, setDiscomId] = useState<string>(initialDiscomId ?? "");
  const [phase, setPhase] = useState<1 | 3>(1);
  const [sanctionedKw, setSanctionedKw] = useState(3);

  const [consMode, setConsMode] = useState<"BILL_BRACKET" | "PRESET" | "MONTHLY_KWH" | "METER_FILE">("MONTHLY_KWH");
  const [bracket] = useState<"LT1500" | "1500_2500" | "2500_4000" | "4000_8000" | "GT8000">("2500_4000");
  const [monthlyKwh, setMonthlyKwh] = useState(400);
  const [ac15t, setAc15t] = useState(1);
  const [ev4w, setEv4w] = useState(0);
  const [outageHrs, setOutageHrs] = useState(2);
  const [intervalData, setIntervalData] = useState<number[] | undefined>(undefined);
  const [meterInfo, setMeterInfo] = useState<string | null>(null);
  const [telemetryOptIn, setTelemetryOptIn] = useState(false);

  const [sizing, setSizing] = useState<"FROM_BILL" | "KWP">(initialKwp ? "KWP" : "FROM_BILL");
  const [kwp, setKwp] = useState(initialKwp ?? 3);
  const [offsetPct, setOffsetPct] = useState(100);
  const [panelW, setPanelW] = useState<400 | 540 | 550 | 600 | 610>(550);
  // BESS-first default: Solar + LFP Battery (Hybrid)
  const [topology, setTopology] = useState<"ON_GRID" | "HYBRID" | "OFF_GRID">("HYBRID");
  const [dcr, setDcr] = useState(true);
  const [batKwh, setBatKwh] = useState(5.12);
  const [finModel, setFinModel] = useState<"CAPEX" | "OPEX" | "BOTH">("CAPEX");
  const [epcCompany, setEpcCompany] = useState("");
  const [consumerName, setConsumerName] = useState("");
  const [epcPricePerW, setEpcPricePerW] = useState<number | undefined>(undefined);
  const [remotePin, setRemotePin] = useState<{ code: string; pin: Pincode | null } | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pdfRefreshKey, setPdfRefreshKey] = useState(0);

  useEffect(() => {
    if (lookupMode !== "PINCODE" || !/^[1-9]\d{5}$/.test(pincode)) {
      setRemotePin(null);
      setPinLoading(false);
      return;
    }
    let cancelled = false;
    setPinLoading(true);
    fetch(`/api/geo/pincode/${pincode}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Pincode | null) => {
        if (!cancelled) setRemotePin({ code: pincode, pin: data });
      })
      .catch(() => {
        if (!cancelled) setRemotePin({ code: pincode, pin: lookupPincode(pincode) });
      })
      .finally(() => {
        if (!cancelled) setPinLoading(false);
      });
    return () => { cancelled = true; };
  }, [pincode, lookupMode]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const token = sp.get("s");
    if (!token) {
      const qPin = sp.get("pincode");
      const qDiscom = sp.get("discom");
      const qKwp = Number(sp.get("kwp"));
      if (qPin && /^[1-9]\d{5}$/.test(qPin)) {
        setLookupMode("PINCODE");
        setPincode(qPin);
        if (qDiscom) setDiscomId(qDiscom);
      } else if (qDiscom && lookupDiscom(qDiscom)) {
        setLookupMode("DISCOM");
        setDiscomId(qDiscom);
      }
      if (Number.isFinite(qKwp) && qKwp >= 1 && qKwp <= 500) {
        setSizing("KWP");
        setKwp(qKwp);
      }
      return;
    }
    try {
      const dec = decodeInputFromUrl(token);
      setPincode(dec.location.pincode);
      setDiscomId(dec.location.discomId);
      setPhase(dec.connection.phase);
      setPanelW(dec.solar.panelW);
      setTopology(dec.solar.topology);
      if (dec.battery?.kwh && dec.battery.kwh > 0) setBatKwh(dec.battery.kwh);
      setDcr(dec.solar.dcr);
      setFinModel(dec.finance.model);
      if (dec.solar.sizing === "KWP" && dec.solar.kwp) { setSizing("KWP"); setKwp(dec.solar.kwp); }
    } catch {
      // Ignore malformed scenario links
    }
  }, []);

  const manualDiscoms = listSimulatableDiscoms();
  const byDiscomPin: Pincode | null = lookupMode === "DISCOM" && discomId ? buildDefaultLocationForDiscom(discomId) : null;
  const serverOrFixturePin: Pincode | null = lookupMode === "PINCODE"
    ? (remotePin?.code === pincode ? remotePin.pin : lookupPincode(pincode))
    : null;
  const pinObj: Pincode | null = lookupMode === "DISCOM" ? byDiscomPin : serverOrFixturePin;
  const resolvedDiscomId = discomId || (pinObj && !pinObj.needsChoice ? pinObj.defaultDiscom : "");
  const packObj: DiscomPack | null = resolvedDiscomId ? lookupDiscom(resolvedDiscomId) : null;
  const step1Gate = lookupMode === "DISCOM"
    ? (pinObj && hasCompleteDiscomTariff(packObj) ? { ok: true, needsChoice: false } : { ok: false, needsChoice: false, reason: "DISCOM_REQUIRED" })
    : canAdvanceFromStep1(pincode, resolvedDiscomId || undefined, pinObj);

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
      monthlyKwh: Math.max(50, monthlyKwh),
      interval: consMode === "METER_FILE" ? intervalData : undefined,
      appliances: { ac15t, ev4w },
      outage: { hoursPerDay: outageHrs },
    },
    solar: { sizing, offsetPct, kwp, panelW, topology, dcr, almm: true },
    battery: { chemistry: "LFP", kwh: topology === "ON_GRID" ? 0 : batKwh, sweep: true },
    finance: { model: finModel },
    epc: mode === "epc" ? { company: epcCompany || undefined, pricePerW: epcPricePerW } : undefined,
  };
  const trimmedConsumer = consumerName.trim() || undefined;
  const proposalInput: InputRaw = trimmedConsumer
    ? { ...rawInput, epc: { ...rawInput.epc, customer: trimmedConsumer } }
    : rawInput;

  const simEnabled = Boolean(pinObj && packObj && hasCompleteDiscomTariff(packObj));
  const sim = useIndiaSimulator(rawInput, packObj, pinObj, simEnabled);
  const { v2, v2Error } = useV2Preview(rawInput, packObj, pinObj, simEnabled);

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

  function jumpToResults() {
    document.getElementById("detailed-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="stack">
      <div className="calc-grid">
        <PrimaryControls
          lookupMode={lookupMode} setLookupMode={setLookupMode}
          pincode={pincode} setPincode={setPincode}
          discomId={discomId} setDiscomId={setDiscomId}
          manualDiscoms={manualDiscoms} pinObj={pinObj} packObj={packObj}
          pinLoading={pinLoading} step1Gate={step1Gate}
          sizing={sizing} setSizing={setSizing}
          monthlyKwh={monthlyKwh} setMonthlyKwh={setMonthlyKwh} setConsMode={setConsMode}
          kwp={kwp} setKwp={setKwp} offsetPct={offsetPct} setOffsetPct={setOffsetPct}
          panelW={panelW} setPanelW={setPanelW}
          topology={topology} setTopology={setTopology}
          mode={mode} setMode={setMode}
          phase={phase} setPhase={setPhase}
          sanctionedKw={sanctionedKw} setSanctionedKw={setSanctionedKw}
          ac15t={ac15t} setAc15t={setAc15t} ev4w={ev4w} setEv4w={setEv4w}
          outageHrs={outageHrs} setOutageHrs={setOutageHrs}
          batKwh={batKwh} setBatKwh={setBatKwh}
          dcr={dcr} setDcr={setDcr}
          finModel={finModel} setFinModel={setFinModel}
          epcCompany={epcCompany} setEpcCompany={setEpcCompany}
          consumerName={consumerName} setConsumerName={setConsumerName}
          epcPricePerW={epcPricePerW} setEpcPricePerW={setEpcPricePerW}
          telemetryOptIn={telemetryOptIn} setTelemetryOptIn={setTelemetryOptIn}
          meterInfo={meterInfo} onMeterUpload={onMeterUpload}
          onJumpToResults={jumpToResults}
          v2={v2}
          compact={compact}
        />

        <CalculatorOutput
          v2={v2}
          running={sim.running}
          error={v2Error ?? sim.error}
          kwpFallback={kwp}
          panelW={panelW}
          topology={topology}
          batKwh={batKwh}
          compact={compact}
        />
      </div>

      {!compact && v2 && (
        <BessSuggestions
          v2={v2}
          topology={topology}
          batKwh={batKwh}
          outageHrs={outageHrs}
          onSelect={(nextTopo, nextKwh) => {
            setTopology(nextTopo);
            if (nextKwh > 0) setBatKwh(nextKwh);
            setPdfRefreshKey((k) => k + 1);
          }}
        />
      )}

      {!compact && sim.result && (
        <section id="detailed-results" className="section-band">
          <ResultsDashboard sim={sim.result} v2={v2} input={proposalInput} epcMode={mode === "epc"} compact={compact} pdfRefreshKey={pdfRefreshKey} />
        </section>
      )}
    </div>
  );
}
