"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import type { Pincode } from "@india-solar/engine";
import { formatArchetypeLabel, getAllV2DiscomsSorted, getDiscomAnchorCity, isDiscomBlocked } from "../lib/dataSourcesV2.js";
import { lookupPincode } from "../lib/fixtures.js";

export function DiscomFinder({
  currentDiscomId,
  compact = false,
}: {
  currentDiscomId?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pincode, setPincode] = useState("");
  const [pinObj, setPinObj] = useState<Pincode | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  const allDiscoms = useMemo(() => getAllV2DiscomsSorted(), []);
  const states = useMemo(() => Array.from(new Set(allDiscoms.map((d) => d.state))).sort(), [allDiscoms]);

  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      setPinObj(null);
      setPinErr(null);
      setPinLoading(false);
      return;
    }
    let cancelled = false;
    setPinLoading(true);
    setPinErr(null);
    fetch(`/api/geo/pincode/${pincode}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Pincode | null) => {
        if (cancelled) return;
        const resolved = data ?? lookupPincode(pincode);
        setPinObj(resolved);
        if (!resolved) setPinErr(`Pincode ${pincode} not found in local shards. Select a DISCOM below.`);
      })
      .catch(() => {
        if (cancelled) return;
        const fallback = lookupPincode(pincode);
        setPinObj(fallback);
        if (!fallback) setPinErr(`Could not resolve pincode ${pincode}. Select a DISCOM below.`);
      })
      .finally(() => { if (!cancelled) setPinLoading(false); });
    return () => { cancelled = true; };
  }, [pincode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDiscoms.filter((d) => {
      if (stateFilter !== "ALL" && d.state !== stateFilter) return false;
      if (!q) return true;
      const city = getDiscomAnchorCity(d.id)?.toLowerCase() ?? "";
      return (
        d.id.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.regulator.toLowerCase().includes(q) ||
        city.includes(q)
      );
    });
  }, [allDiscoms, stateFilter, query]);

  const discomSelect = (
    <span className="input-box">
      <select
        aria-label="Select DISCOM"
        value={currentDiscomId ?? ""}
        onChange={(e) => {
          if (e.target.value) router.push(`/discom/${e.target.value}/net-metering`);
        }}
      >
        <option value="">Jump to DISCOM…</option>
        {allDiscoms.map((d) => {
          const city = getDiscomAnchorCity(d.id);
          return (
            <option key={d.id} value={d.id}>
              {d.id}{city ? ` — ${city}` : ""} ({d.state})
            </option>
          );
        })}
      </select>
    </span>
  );

  const pinLookup = (
    <div className="split-equal">
      <span className="input-box">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          aria-label="Lookup DISCOM by 6-digit pincode"
          placeholder="6-digit pincode (e.g. 411001)"
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
        />
        <span className="input-suffix">PIN</span>
      </span>
      {discomSelect}
    </div>
  );

  const pinResult = (
    <>
      {pinLoading && <div className="small muted mt-1">Looking up pincode {pincode}…</div>}
      {pinErr && <div className="alert alert-error mt-1 small">{pinErr}</div>}
      {!pinLoading && pinObj && (
        <div className="alert mt-1 row-between">
          <span className="small">
            <strong>{pinObj.city}, {pinObj.state} ({pinObj.pincode})</strong>
            {pinObj.needsChoice ? " — Multiple DISCOMs serve this pincode:" : ` — Served by ${pinObj.defaultDiscom}`}
          </span>
          <div className="row-wrap">
            {pinObj.discomIds.map((id) => {
              const exists = allDiscoms.some((d) => d.id === id);
              return exists ? (
                <Link key={id} href={`/discom/${id}/net-metering`} className={`btn btn-sm ${id === currentDiscomId ? "" : "btn-primary"}`}>
                  View {id} →
                </Link>
              ) : (
                <span key={id} className="badge badge-amber">{id} (no v2 pack)</span>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  if (compact) {
    return (
      <div className="card" style={{ padding: "14px 16px" }}>
        <div className="row-between" style={{ marginBottom: 8 }}>
          <span className="small"><strong>Switch pincode, city, or DISCOM</strong></span>
          <Link href="/discom" className="small">Browse all {allDiscoms.length} →</Link>
        </div>
        {pinLookup}
        {pinResult}
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="ctrl-head" style={{ marginBottom: 8 }}>
          <span className="ctrl-label">Find your DISCOM by pincode or utility name</span>
          <span className="ctrl-value">{allDiscoms.length} v2 DISCOM packs</span>
        </div>
        {pinLookup}
        {pinResult}

        <div className="split-filter-bar">
          <span className="input-box">
            <input
              type="text"
              aria-label="Filter DISCOMs by city, state, regulator, or ID"
              placeholder="Filter by city, DISCOM ID, state, or regulator…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </span>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button type="button" className={`btn btn-sm ${stateFilter === "ALL" ? "btn-primary" : ""}`} onClick={() => setStateFilter("ALL")}>All</button>
            {states.map((st) => (
              <button key={st} type="button" className={`btn btn-sm ${stateFilter === st ? "btn-primary" : ""}`} onClick={() => setStateFilter(st)}>
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>DISCOM</th>
                <th>Anchor city / State</th>
                <th>Tariff archetype</th>
                <th>Cycle</th>
                <th>Export rate</th>
                <th>Confidence</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const blocked = isDiscomBlocked(d);
                const city = getDiscomAnchorCity(d.id);
                return (
                  <tr key={d.id}>
                    <td><Link href={`/discom/${d.id}/net-metering`}><strong>{d.id}</strong></Link></td>
                    <td>{city ? `${city}, ` : ""}{d.state}</td>
                    <td className="small">{formatArchetypeLabel(d)}</td>
                    <td className="small">{d.cycle}</td>
                    <td className="small">{d.metering.exportRate != null ? `₹${d.metering.exportRate}/kWh` : "BLOCKED"}</td>
                    <td><span className={`badge ${d.meta.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>{d.meta.confidence}</span></td>
                    <td>
                      <Link href={`/discom/${d.id}/net-metering`} className={`badge ${blocked ? "badge-red" : "badge-green"}`}>
                        {blocked ? "Blocked" : "View →"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="small muted">No DISCOM packs match your filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
