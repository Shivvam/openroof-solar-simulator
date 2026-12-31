"use client";
import React, { useState } from "react";
import type { HourPoint, RichSimulationResult } from "@india-solar/engine";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function polyline(pts: HourPoint[], key: "pvKw" | "loadKw" | "expKw" | "impKw", maxKw: number, w: number, h: number, pad: number) {
  return pts
    .map((p, i) => {
      const x = pad + (i / 23) * (w - pad * 2);
      const y = h - pad - (Math.max(0, p[key]) / maxKw) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function SeasonDayChart({ seasons }: { seasons: RichSimulationResult["seasons"] }) {
  const [tab, setTab] = useState<"summer" | "monsoon" | "winter">("summer");
  const cur = seasons[tab];
  const maxKw = Math.max(
    1,
    ...cur.points.map((p) => Math.max(p.pvKw, p.loadKw, p.impKw, p.expKw)),
  );
  const w = 640, h = 220, pad = 30;

  return (
    <div className="card">
      <div className="row-between mb-1">
        <div>
          <h3 style={{ margin: 0 }}>3-Season Indian Day Profile</h3>
          <p className="small muted" style={{ margin: "2px 0 0" }}>{cur.label} — hourly average kW (IST, 15-min simulation)</p>
        </div>
        <div className="seg seg-compact" style={{ width: "auto", maxWidth: "100%" }} role="group" aria-label="Season">
          {(["summer", "monsoon", "winter"] as const).map((k) => (
            <button
              key={k}
              type="button"
              className={`seg-btn ${tab === k ? "active" : ""}`}
              onClick={() => setTab(k)}
            >
              {k === "summer" ? "Apr–May" : k === "monsoon" ? "Jul–Aug" : "Dec–Jan"}
            </button>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", marginTop: 10 }} role="img" aria-label={`Day profile chart for ${cur.label}`}>
        {[0, 0.5, 1].map((frac) => {
          const y = h - pad - frac * (h - pad * 2);
          return (
            <line key={frac} x1={pad} y1={y} x2={w - pad} y2={y} stroke="rgba(0,0,0,0.07)" />
          );
        })}
        <text x={pad - 6} y={pad + 4} textAnchor="end" fontSize={10} fill="#6b7280">{maxKw.toFixed(1)}</text>
        <text x={pad - 6} y={h - pad} textAnchor="end" fontSize={10} fill="#6b7280">0</text>
        {[0, 6, 12, 18, 23].map((hr) => (
          <text key={hr} x={pad + (hr / 23) * (w - pad * 2)} y={h - 10} textAnchor="middle" fontSize={10} fill="#6b7280">
            {String(hr).padStart(2, "0")}:00
          </text>
        ))}
        <polyline fill="none" stroke="#b45309" strokeWidth={2.5} points={polyline(cur.points, "pvKw", maxKw, w, h, pad)} />
        <polyline fill="none" stroke="#52525b" strokeWidth={2} points={polyline(cur.points, "loadKw", maxKw, w, h, pad)} />
        <polyline fill="none" stroke="#047857" strokeWidth={1.6} strokeDasharray="4 3" points={polyline(cur.points, "expKw", maxKw, w, h, pad)} />
        <polyline fill="none" stroke="#b91c1c" strokeWidth={1.4} strokeDasharray="3 3" points={polyline(cur.points, "impKw", maxKw, w, h, pad)} />
      </svg>
      <div className="row-wrap small muted mt-1" style={{ gap: 16 }}>
        <span style={{ color: "#b45309" }}>● PV Solar</span>
        <span style={{ color: "#52525b" }}>● Load</span>
        <span style={{ color: "#047857" }}>-- Export</span>
        <span style={{ color: "#b91c1c" }}>-- Grid Import</span>
      </div>
    </div>
  );
}

export function MonthlyGenChart({ monthKwh }: { monthKwh: number[] }) {
  const max = Math.max(1, ...monthKwh);
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Monthly generation (kWh)</h3>
      <div className="stack" style={{ gap: 8, marginTop: 14 }}>
        {monthKwh.map((kwh, idx) => (
          <div className="bar-row" key={MONTHS[idx]}>
            <span>{MONTHS[idx]}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(kwh / max) * 100}%`, background: "#b45309" }} />
            </div>
            <span className="mono" style={{ textAlign: "right" }}>{kwh.toLocaleString("en-IN")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LossWaterfall({ lossPct }: { lossPct: RichSimulationResult["output"]["generation"]["lossPct"] }) {
  const items = [
    { label: "Temp", pct: lossPct.temperature },
    { label: "Soiling", pct: lossPct.soiling },
    { label: "Shading", pct: lossPct.shading },
    { label: "Wiring", pct: lossPct.wiring },
    { label: "Inverter", pct: lossPct.inverter },
    { label: "Outage", pct: lossPct.outage },
  ];
  const max = Math.max(10, ...items.map((x) => x.pct));
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Loss breakdown (%)</h3>
      <div className="stack" style={{ gap: 10, marginTop: 14 }}>
        {items.map((it) => (
          <div className="bar-row" key={it.label}>
            <span>{it.label}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${Math.min(100, (it.pct / max) * 100)}%`, background: "#374151" }} />
            </div>
            <span className="mono" style={{ textAlign: "right" }}>{it.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
