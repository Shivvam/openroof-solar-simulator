import { AVG_MONTH_DAYS, CONSTANTS, GLASS_SQM } from "../constants.js";

export interface ArraySizeInput {
  mode: "FROM_BILL" | "KWP" | "PANELS";
  monthlyKwh?: number;
  offsetPct?: number;
  psh?: number;
  kwp?: number;
  panels?: number;
  panelW: number;
  glassSqm?: number;
  roofMult?: number;
  retention?: number;
}

export interface ArraySizeResult {
  panels: number;
  panelW: number;
  kwp: number;
  targetKwp: number;
  glassSqm: number;
  roofSqm: number;
  roofSqft: number;
  rows: number;
  cols: number;
}

export function sizeIndiaArray(inp: ArraySizeInput): ArraySizeResult {
  const retention = inp.retention ?? CONSTANTS.sizing.retention;
  const roofMult = inp.roofMult ?? CONSTANTS.sizing.roofMult;
  const glass = inp.glassSqm ?? GLASS_SQM[String(inp.panelW)] ?? 2.58;
  let targetKwp = 0;
  let panels = 0;

  if (inp.mode === "PANELS" && inp.panels !== undefined) {
    panels = Math.max(0, Math.round(inp.panels));
    targetKwp = (panels * inp.panelW) / 1000;
  } else if (inp.mode === "KWP" && inp.kwp !== undefined) {
    targetKwp = Math.max(0, inp.kwp);
    panels = targetKwp > 0 ? Math.ceil((1000 * targetKwp) / inp.panelW) : 0;
  } else {
    const monthlyKwh = Math.max(0, inp.monthlyKwh ?? 0);
    const offset = (inp.offsetPct ?? 100) / 100;
    const psh = Math.max(1, inp.psh ?? 5);
    targetKwp = (monthlyKwh * offset) / (AVG_MONTH_DAYS * psh * retention);
    panels = targetKwp > 0 ? Math.ceil((1000 * targetKwp) / inp.panelW) : 0;
  }

  const kwp = Number(((panels * inp.panelW) / 1000).toFixed(4));
  const roofSqm = panels * glass * roofMult;
  const roofSqft = roofSqm * 10.7639;
  const cols = panels === 0 ? 0 : Math.ceil(Math.sqrt(panels * 1.4));
  const rows = panels === 0 ? 0 : Math.ceil(panels / cols);

  return {
    panels,
    panelW: inp.panelW,
    kwp,
    targetKwp,
    glassSqm: glass,
    roofSqm,
    roofSqft,
    rows,
    cols,
  };
}
