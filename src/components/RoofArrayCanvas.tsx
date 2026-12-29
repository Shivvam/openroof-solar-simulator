"use client";
import React, { useMemo } from "react";
import { computePanelRects } from "../lib/simulatorFlow.js";

export function RoofArrayCanvas({ kwp, panelW }: { kwp: number; panelW: number }) {
  const { count, rects } = useMemo(() => computePanelRects(kwp, panelW), [kwp, panelW]);
  const w = Math.max(200, ...rects.map((r) => r.x + r.w + 12));
  const h = Math.max(120, ...rects.map((r) => r.y + r.h + 12));
  return (
    <svg
      role="img"
      aria-label={`Solar array layout with ${count} panels`}
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", maxWidth: 360, height: "auto" }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="#1d4ed8" stroke="#eff6ff" rx={2} />
      ))}
    </svg>
  );
}
