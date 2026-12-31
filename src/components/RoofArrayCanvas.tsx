"use client";
import React, { useMemo } from "react";
import { computePanelRects } from "../lib/simulatorFlow.js";

export function RoofArrayCanvas({ kwp, panelW }: { kwp: number; panelW: number }) {
  const { count } = useMemo(() => computePanelRects(kwp, panelW), [kwp, panelW]);
  const capped = Math.min(Math.max(1, count), 72);
  const cols = Math.max(2, Math.min(8, Math.ceil(Math.sqrt(capped * 1.45))));
  const rows = Math.max(1, Math.ceil(capped / cols));

  // Scale cells responsively to fit inside the isometric container viewport
  const cqw = (54 / Math.max(cols, 1)).toFixed(3);
  const cqh = (58 / Math.max(rows, 1)).toFixed(3);

  const stageStyle = {
    "--cell": `max(3px, min(38px, ${cqw}cqw, ${cqh}cqh))`,
    "--gap": "max(1px, calc(var(--cell) * 0.12))",
  } as React.CSSProperties;

  const slabStyle: React.CSSProperties = {
    width: `calc(${cols} * (var(--cell) + var(--gap)) + var(--cell) * 2.2)`,
    height: `calc(${rows} * (var(--cell) + var(--gap)) + var(--cell) * 2.2)`,
  };

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${cols}, var(--cell))`,
    gap: "var(--gap)",
  };

  return (
    <div
      className="iso-stage"
      role="img"
      aria-label={`Solar array layout with ${count} panels`}
      style={stageStyle}
    >
      <div className="iso-plane" aria-hidden="true">
        <div className="iso-slab" style={slabStyle} />
        <div className="iso-grid" style={gridStyle}>
          {Array.from({ length: capped }).map((_, idx) => (
            <div
              key={`${capped}-${idx}`}
              className="iso-cell"
              style={{
                width: "var(--cell)",
                height: "var(--cell)",
                animationDelay: `${Math.min(idx * 10, 260)}ms`,
              }}
            />
          ))}
        </div>
      </div>
      {count > capped && (
        <span
          className="badge"
          style={{ position: "absolute", bottom: 10, right: 10 }}
        >
          Showing {capped} of {count} panels
        </span>
      )}
    </div>
  );
}
