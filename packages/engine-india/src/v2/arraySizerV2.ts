import { CONSTANTS_V2 } from "./contractsV2.js";
import { runIndiaPvModelV2, type PvModelV2Input } from "./pvModelV2.js";

export interface ArraySizeV2Result {
  panels: number;
  panelW: number;
  kwp: number;
  targetKwp: number;
  unitAnnualKwhPerKwp: number;
  glassSqm: number;
  roofSqm: number;
  roofSqft: number;
  rows: number;
  cols: number;
  maxAllowedKw: number;
  sanctionedLoadWarning: boolean;
}

/**
 * Self-consistent v2 array sizer: probes a 1.0 kWp site model instead of using static retention=0.86.
 */
export function sizeIndiaArrayV2(params: {
  mode: "FROM_BILL" | "KWP" | "PANELS";
  monthlyKwh?: number;
  offsetPct?: number;
  kwp?: number;
  panels?: number;
  panelW: number;
  roofMult?: number;
  sanctionedKw: number;
  maxSolarToSanctionedRatio: number;
  pvProbeInput: Omit<PvModelV2Input, "kwp">;
}): ArraySizeV2Result {
  const probe = runIndiaPvModelV2({ ...params.pvProbeInput, kwp: 1.0 });
  const unitAnnualKwhPerKwp = Math.max(400, probe.yearKwh);
  const roofMult = params.roofMult ?? CONSTANTS_V2.sizing.roofMult;
  const glassSqm = (CONSTANTS_V2.sizing.glassSqm as Record<string, number>)[String(params.panelW)] ?? 2.574;

  let targetKwp = 0;
  let panels = 0;
  if (params.mode === "PANELS" && params.panels !== undefined) {
    panels = Math.max(0, Math.round(params.panels));
    targetKwp = (panels * params.panelW) / 1000;
  } else if (params.mode === "KWP" && params.kwp !== undefined) {
    targetKwp = Math.max(0, params.kwp);
    panels = targetKwp > 0 ? Math.ceil((1000 * targetKwp) / params.panelW) : 0;
  } else {
    const annualTarget = Math.max(0, params.monthlyKwh ?? 0) * 12 * ((params.offsetPct ?? 100) / 100);
    targetKwp = annualTarget / unitAnnualKwhPerKwp;
    panels = targetKwp > 0 ? Math.ceil((1000 * targetKwp) / params.panelW) : 0;
  }

  const kwp = Number(((panels * params.panelW) / 1000).toFixed(4));
  const roofSqm = panels * glassSqm * roofMult;
  const roofSqft = roofSqm * 10.7639;
  const cols = panels === 0 ? 0 : Math.ceil(Math.sqrt(panels * 1.4));
  const rows = panels === 0 ? 0 : Math.ceil(panels / cols);
  const maxAllowedKw = params.sanctionedKw * params.maxSolarToSanctionedRatio;

  return {
    panels,
    panelW: params.panelW,
    kwp,
    targetKwp,
    unitAnnualKwhPerKwp,
    glassSqm,
    roofSqm,
    roofSqft,
    rows,
    cols,
    maxAllowedKw,
    sanctionedLoadWarning: kwp > maxAllowedKw + 1e-6,
  };
}
