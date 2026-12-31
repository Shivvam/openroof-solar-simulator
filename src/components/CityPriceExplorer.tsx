"use client";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { InputSchema, buildIndiaProposal, type DiscomPack, type Pincode } from "@india-solar/engine";
import { formatArchetypeLabel, getDiscomAnchorCity } from "../lib/dataSourcesV2.js";
import {
  buildDefaultLocationForDiscom,
  hasCompleteDiscomTariff,
  listSimulatableDiscoms,
  lookupDiscom,
  lookupPincode,
} from "../lib/fixtures.js";
import { canAdvanceFromStep1 } from "../lib/simulatorFlow.js";
import { UNIVERSAL_DISCOM_PACKS } from "../lib/v2DiscomRegistry.js";

const SIZES = [2, 3, 5, 10] as const;

function citySlug(city: string): string {
  return city.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function CityPriceExplorer({
  initialPincode = "",
  initialDiscomId = "",
}: {
  initialPincode?: string;
  initialDiscomId?: string;
}) {
  const [lookupMode, setLookupMode] = useState<"PINCODE" | "CITY">(initialDiscomId && !initialPincode ? "CITY" : "PINCODE");
  const [pincode, setPincode] = useState(initialPincode);
  const [discomId, setDiscomId] = useState(initialDiscomId);
  const [remotePin, setRemotePin] = useState<{ code: string; pin: Pincode | null } | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const manualDiscoms = useMemo(() => listSimulatableDiscoms(), []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const qPin = sp.get("pincode");
    const qDiscom = sp.get("discom");
    if (qPin && /^[1-9]\d{5}$/.test(qPin)) {
      setLookupMode("PINCODE");
      setPincode(qPin);
      if (qDiscom) setDiscomId(qDiscom);
    } else if (qDiscom && lookupDiscom(qDiscom)) {
      setLookupMode("CITY");
      setDiscomId(qDiscom);
    }
  }, []);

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

  const pinObj: Pincode | null = lookupMode === "CITY"
    ? (discomId ? buildDefaultLocationForDiscom(discomId) : null)
    : (remotePin?.code === pincode ? remotePin.pin : lookupPincode(pincode));

  const resolvedDiscomId = discomId || (pinObj && !pinObj.needsChoice ? pinObj.defaultDiscom : "");
  const packObj: DiscomPack | null = resolvedDiscomId ? lookupDiscom(resolvedDiscomId) : null;
  const readyGate = lookupMode === "CITY"
    ? (pinObj && hasCompleteDiscomTariff(packObj) ? { ok: true, needsChoice: false } : { ok: false, needsChoice: false, reason: "SELECT_CITY" })
    : (/^[1-9]\d{5}$/.test(pincode) ? canAdvanceFromStep1(pincode, resolvedDiscomId || undefined, pinObj) : { ok: false, needsChoice: false, reason: "ENTER_PINCODE" });

  useEffect(() => {
    const sp = new URLSearchParams();
    if (lookupMode === "PINCODE" && /^[1-9]\d{5}$/.test(pincode)) {
      sp.set("pincode", pincode);
      if (discomId) sp.set("discom", discomId);
    } else if (lookupMode === "CITY" && discomId) {
      sp.set("discom", discomId);
    }
    const next = sp.toString() ? `${window.location.pathname}?${sp.toString()}` : window.location.pathname;
    window.history.replaceState(null, "", next);
  }, [lookupMode, pincode, discomId]);

  const rows = useMemo(() => {
    if (!readyGate.ok || !pinObj || !packObj) return null;
    return SIZES.map((kwp) => ({
      kwp,
      out: buildIndiaProposal({
        input: InputSchema.parse({
          asOf: "2027-01-15",
          location: { pincode: pinObj.pincode, state: pinObj.state, city: pinObj.city, discomId: packObj.id },
          solar: { sizing: "KWP", kwp, panelW: 550, topology: "ON_GRID", dcr: true },
        }),
        pack: packObj,
        pincode: pinObj,
      }),
    }));
  }, [readyGate.ok, pinObj, packObj]);

  const uPack = packObj ? UNIVERSAL_DISCOM_PACKS[packObj.id] : undefined;
  const r3 = rows?.[1]?.out;
  const slug = pinObj ? citySlug(pinObj.city) : "";
  const hasDetailRoute = Boolean(packObj && getDiscomAnchorCity(packObj.id)?.toLowerCase() === pinObj?.city.toLowerCase());
  const simHref = pinObj && packObj ? `/?pincode=${encodeURIComponent(pinObj.pincode)}&discom=${encodeURIComponent(packObj.id)}` : "/";

  function selectCity(id: string) {
    setLookupMode("CITY");
    setDiscomId(id);
    setPincode("");
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between" style={{ alignItems: "flex-end", gap: 16 }}>
          <div style={{ flex: "1 1 320px" }}>
            <div className="ctrl-head" style={{ marginBottom: 8 }}>
              <label className="ctrl-label" htmlFor={lookupMode === "PINCODE" ? "cp-pin" : "cp-city"}>
                Choose your city, DISCOM, or 6-digit pincode
              </label>
              <span className="ctrl-value">
                {pinLoading ? "Looking up…" : pinObj ? `${pinObj.city}, ${pinObj.state}` : "No city locked"}
              </span>
            </div>
            <div className="split-input-toggle">
              {lookupMode === "PINCODE" ? (
                <span className="input-box">
                  <input
                    id="cp-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit pincode (e.g. 411001, 560001, 462016)"
                    value={pincode}
                    onChange={(e) => { setPincode(e.target.value.replace(/\D/g, "")); setDiscomId(""); }}
                  />
                  <span className="input-suffix">PIN</span>
                </span>
              ) : (
                <span className="input-box">
                  <select id="cp-city" value={discomId} onChange={(e) => setDiscomId(e.target.value)}>
                    <option value="">Select city / DISCOM…</option>
                    {manualDiscoms.map((d) => {
                      const city = getDiscomAnchorCity(d.id);
                      return (
                        <option key={d.id} value={d.id}>
                          {city ? `${city} — ` : ""}{d.id} ({d.state})
                        </option>
                      );
                    })}
                  </select>
                </span>
              )}
              <div className="seg seg-compact" style={{ width: "auto" }}>
                <button type="button" className={`seg-btn ${lookupMode === "PINCODE" ? "active" : ""}`}
                  onClick={() => { setLookupMode("PINCODE"); setDiscomId(""); }}>PIN</button>
                <button type="button" className={`seg-btn ${lookupMode === "CITY" ? "active" : ""}`}
                  onClick={() => { setLookupMode("CITY"); setPincode(""); }}>City / DISCOM</button>
              </div>
            </div>
          </div>
          {(pincode || discomId) && (
            <button type="button" className="btn btn-sm" onClick={() => { setPincode(""); setDiscomId(""); }}>
              Clear
            </button>
          )}
        </div>

        {lookupMode === "PINCODE" && pinObj?.needsChoice && (
          <div className="alert mt-2">
            <strong>Multiple DISCOMs serve {pinObj.pincode} ({pinObj.city}).</strong> Select yours:
            <div className="row-wrap mt-1">
              {pinObj.discomIds.map((id) => (
                <button key={id} type="button" className={`btn btn-sm ${discomId === id ? "btn-primary" : ""}`}
                  onClick={() => setDiscomId(id)}>{id}</button>
              ))}
            </div>
          </div>
        )}

        {!pinLoading && lookupMode === "PINCODE" && /^[1-9]\d{5}$/.test(pincode) && !readyGate.ok && !pinObj?.needsChoice && (
          <div className="alert alert-error mt-2 row-between">
            <span className="small">
              {readyGate.reason === "DISCOM_TARIFF_UNAVAILABLE" && pinObj
                ? `${pinObj.city} (${pinObj.pincode}) maps to ${resolvedDiscomId || pinObj.defaultDiscom}, whose complete tariff slabs are not yet loaded. Pick another city/DISCOM or inspect its net-metering status.`
                : `Pincode ${pincode} was not found in the local pincode shards. Switch to City / DISCOM to pick a covered utility.`}
            </span>
            <div className="row-wrap">
              {resolvedDiscomId && UNIVERSAL_DISCOM_PACKS[resolvedDiscomId] && (
                <Link href={`/discom/${resolvedDiscomId}/net-metering`} className="btn btn-sm">View {resolvedDiscomId}</Link>
              )}
              <button type="button" className="btn btn-sm" onClick={() => { setLookupMode("CITY"); setPincode(""); }}>Pick City</button>
            </div>
          </div>
        )}
      </div>

      {rows && pinObj && packObj && r3 ? (
        <>
          <div className="card">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0 }}>Solar panel prices in {pinObj.city} ({pinObj.pincode})</h2>
                <p className="small muted" style={{ margin: "4px 0 0" }}>
                  {packObj.id} · {packObj.regulator} ({pinObj.state}) · {pinObj.sunHours ? `${pinObj.sunHours} sun hrs/day · ` : ""}
                  3 kW est. {r3.generation.yearKwh.toLocaleString("en-IN")} kWh/yr · net ₹{r3.money.capex.net.toLocaleString("en-IN")} after ₹{(r3.money.capex.cfa + r3.money.capex.topup).toLocaleString("en-IN")} subsidy.
                </p>
              </div>
              {uPack && (
                <span className={`badge ${uPack.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>
                  {uPack.meta.confidence} · {uPack.cycle.toLowerCase()}
                </span>
              )}
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Size</th><th className="num">Roof</th><th className="num">Gen/yr</th><th className="num">Gross (incl. GST)</th><th className="num">Subsidy</th><th className="num">Net cost</th><th className="num">Payback</th><th>Detail</th></tr>
                </thead>
                <tbody>
                  {rows.map(({ kwp, out }) => (
                    <tr key={kwp}>
                      <td><strong>{kwp} kW</strong></td>
                      <td className="num">{out.layout.roofSqft.toFixed(0)} sqft</td>
                      <td className="num">{out.generation.yearKwh.toLocaleString("en-IN")} kWh</td>
                      <td className="num">₹{out.money.invoice.gross.toLocaleString("en-IN")}</td>
                      <td className="num">₹{(out.money.capex.cfa + out.money.capex.topup).toLocaleString("en-IN")}</td>
                      <td className="num"><strong>₹{out.money.capex.net.toLocaleString("en-IN")}</strong></td>
                      <td className="num">{out.money.capex.paybackY ? `${out.money.capex.paybackY.toFixed(1)} yrs` : "N/A"}</td>
                      <td>
                        {hasDetailRoute
                          ? <Link href={`/solar-panel/${slug}/${kwp}kw-price`}>View →</Link>
                          : <Link href={`${simHref}&kwp=${kwp}`}>Simulate →</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="assumptions-card">
            <div className="assumptions-title">Local DISCOM rules ({packObj.id})</div>
            <ul>
              {uPack && <li>Tariff archetype: <strong>{formatArchetypeLabel(uPack)}</strong> ({packObj.tariffRef})</li>}
              <li>1-Phase meter fee: ₹{packObj.metering.meterFee.p1.toLocaleString("en-IN")} · 3-Phase: ₹{packObj.metering.meterFee.p3.toLocaleString("en-IN")}</li>
              <li>Deemed feasibility limit: {packObj.metering.deemedKw} kW · Mechanism: {packObj.metering.domestic} ({packObj.metering.settlement})</li>
              <li>Estimates are calculated dynamically using the selected pincode and DISCOM pack. Verify live DISCOM orders before purchase.</li>
            </ul>
          </div>

          <div className="row-wrap">
            <Link href={simHref} className="btn btn-primary btn-arrow">Customize {pinObj.city} in Simulator <span aria-hidden="true">→</span></Link>
            <Link href={`/discom/${packObj.id}/net-metering`} className="btn">{packObj.id} Net Metering Rules</Link>
          </div>
        </>
      ) : (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Browse covered cities &amp; DISCOM anchors</h2>
          <p className="small muted" style={{ marginTop: 0 }}>
            Pick any city below to compute live 2–10 kW pricing, subsidy, and net-metering rules — or enter any 6-digit pincode above.
          </p>
          <div className="grid-3">
            {manualDiscoms.map((d) => {
              const city = getDiscomAnchorCity(d.id) ?? d.id;
              return (
                <button key={d.id} type="button" className="btn"
                  style={{ justifyContent: "space-between", textAlign: "left", padding: "12px 14px", height: "auto" }}
                  onClick={() => selectCity(d.id)}>
                  <span><strong>{city}</strong><span className="small muted" style={{ display: "block" }}>{d.id} · {d.state}</span></span>
                  <span aria-hidden="true">→</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
