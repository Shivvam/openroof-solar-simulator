import electricalCatalog from "../../../../data/catalog/electrical.json" with { type: "json" };
import type { ClimateCell } from "./climatology.js";
import type { StructureType } from "./contractsV2.js";

const K_MOUNT: Record<StructureType, number> = {
  ELEVATED_2M: 0.028,
  PERGOLA_HEAVY: 0.028,
  STANDARD_TILT: 0.030,
  FLUSH_TIN: 0.035,
};

export interface InverterSpecV2 {
  kva: number;
  brand: string;
  model: string;
  phase: string;
  maxVdc: number;
  mpptMinVdc: number;
  mpptMaxVdc: number;
  mppts: number;
  mpptMaxCurrentA: number;
  mpptMaxIscA: number;
  effPct: number;
  ratedAcKw: number;
  offGridPeakKw: number;
  maxBattChgKw: number;
  maxBattDisKw: number;
}

export interface StringPlanV2 {
  inverter: InverterSpecV2;
  strings: number;
  perString: number;
  perMpptStrings: number[];
  coldVoc: number;
  hotVmp: number;
  coldVmp: number;
  mpptCurrentA: number;
  mpptIscA: number;
  effTempMinC: number;
  effCellMaxC: number;
}

function getInverterPool(topology: "ON_GRID" | "HYBRID" | "OFF_GRID", phase: 1 | 3): InverterSpecV2[] {
  const isHybrid = topology !== "ON_GRID";
  const raw = isHybrid ? electricalCatalog.hybridInverters : electricalCatalog.inverters;
  const phaseTag = phase === 1 ? "1-Ph" : "3-Ph";
  const normalized: InverterSpecV2[] = raw.map((inv) => ({
    kva: inv.kva,
    brand: inv.brand,
    model: inv.model,
    phase: inv.phase,
    maxVdc: inv.maxVdc,
    mpptMinVdc: inv.mpptMinVdc,
    mpptMaxVdc: inv.mpptMaxVdc,
    mppts: inv.mppts,
    // Standard datasheet current limits: 18 A/MPPT for LV hybrid <= 10 kVA, 13-16 A for string / 26+ A HV
    mpptMaxCurrentA: isHybrid ? (inv.kva <= 10 ? 18 : 26) : (inv.kva <= 3 ? 16 : 26),
    mpptMaxIscA: isHybrid ? (inv.kva <= 10 ? 22 : 34) : (inv.kva <= 3 ? 20 : 34),
    effPct: inv.effPct,
    ratedAcKw: inv.kva,
    offGridPeakKw: isHybrid ? inv.kva * 2 : 0,
    maxBattChgKw: isHybrid ? inv.kva : 0,
    maxBattDisKw: isHybrid ? inv.kva : 0,
  }));
  const byPhase = normalized.filter((x) => x.phase.startsWith(phaseTag));
  return byPhase.length > 0 ? byPhase : normalized;
}

/**
 * Climate-bounded, topology-matched string & inverter sizer with 4 hardware checks:
 * 1) Ns * Voc_cold <= maxVdc * 0.98
 * 2) Ns * Vmp_hot  >= mpptMinVdc
 * 3) Ns * Vmp_cold <= mpptMaxVdc
 * 4) Np_mppt * Imp <= mpptMaxCurrentA and Np_mppt * Isc * 1.25 <= mpptMaxIscA
 */
export function planStringsV2(params: {
  panels: number;
  panelW: number;
  kwp: number;
  topology: "ON_GRID" | "HYBRID" | "OFF_GRID";
  phase: 1 | 3;
  cell: ClimateCell;
  structureType?: StructureType;
  tech?: "PERC" | "TOPCON" | "NTYPE";
  overrideKva?: number;
}): StringPlanV2 {
  const mods = electricalCatalog.modules as Record<string, {
    voc: number; vmp: number; isc: number; imp: number;
    tempCoeffVocPctC: number; tempCoeffPmpPctC: number;
  }>;
  const mod = mods[String(params.panelW)];
  if (!mod) throw new Error(`STRING_WINDOW: unknown module wattage ${params.panelW}`);

  const pool = getInverterPool(params.topology, params.phase);
  const inv = params.overrideKva
    ? (pool.find((x) => x.kva >= params.overrideKva!) ?? pool[pool.length - 1])
    : (pool.find((x) => x.kva >= params.kwp * 0.85) ?? pool[pool.length - 1]);

  const kMount = K_MOUNT[params.structureType ?? "STANDARD_TILT"];
  const tMinC = params.cell.tMinDesignC;
  const tCellMaxC = params.cell.tMaxDesignC + kMount * 1000;
  const betaVoc = mod.tempCoeffVocPctC / 100;
  const betaVmp = (params.tech === "PERC" ? -0.0038 : mod.tempCoeffPmpPctC / 100);

  const vocColdMod = mod.voc * (1 + betaVoc * (tMinC - 25));
  const vmpColdMod = mod.vmp * (1 + betaVmp * (tMinC - 25));
  const vmpHotMod = mod.vmp * (1 + betaVmp * (tCellMaxC - 25));

  const maxNs = Math.floor(Math.min((inv.maxVdc * 0.98) / vocColdMod, inv.mpptMaxVdc / vmpColdMod));
  const minNs = Math.ceil(inv.mpptMinVdc / vmpHotMod);

  if (params.panels === 0) {
    return {
      inverter: inv, strings: 0, perString: 0, perMpptStrings: [],
      coldVoc: 0, hotVmp: 0, coldVmp: 0, mpptCurrentA: 0, mpptIscA: 0,
      effTempMinC: tMinC, effCellMaxC: tCellMaxC,
    };
  }

  // Auto multi-MPPT partitioning: try fewest balanced strings that fit [minNs..maxNs] and current limits
  const minStrings = Math.max(1, Math.ceil(params.panels / Math.max(1, maxNs)));
  for (let strings = minStrings; strings <= params.panels; strings++) {
    const perString = Math.ceil(params.panels / strings);
    const minPerString = Math.floor(params.panels / strings);
    if (perString > maxNs || minPerString < minNs) continue;

    const coldVoc = Number((perString * vocColdMod).toFixed(1));
    const coldVmp = Number((perString * vmpColdMod).toFixed(1));
    const hotVmp = Number((minPerString * vmpHotMod).toFixed(1));
    if (coldVoc > inv.maxVdc * 0.98 || coldVmp > inv.mpptMaxVdc || hotVmp < inv.mpptMinVdc) continue;

    const maxParallelPerMppt = Math.ceil(strings / Math.max(1, inv.mppts));
    const mpptCurrentA = Number((maxParallelPerMppt * mod.imp).toFixed(2));
    const mpptIscA = Number((maxParallelPerMppt * mod.isc * 1.25).toFixed(2));
    if (mpptCurrentA > inv.mpptMaxCurrentA || mpptIscA > inv.mpptMaxIscA) continue;

    const perMpptStrings = new Array<number>(inv.mppts).fill(0);
    for (let i = 0; i < strings; i++) perMpptStrings[i % inv.mppts]++;

    return {
      inverter: inv, strings, perString, perMpptStrings,
      coldVoc, hotVmp, coldVmp, mpptCurrentA, mpptIscA,
      effTempMinC: tMinC, effCellMaxC: Number(tCellMaxC.toFixed(1)),
    };
  }

  throw new Error(
    `STRING_WINDOW: ${params.panels}x${params.panelW}W cannot satisfy ${inv.model} ` +
    `(maxVdc=${inv.maxVdc}V, MPPT=${inv.mpptMinVdc}-${inv.mpptMaxVdc}V, ${inv.mppts} MPPTs, ` +
    `maxI=${inv.mpptMaxCurrentA}A) at ${tMinC}C..${tCellMaxC.toFixed(0)}C cell (Ns in [${minNs}..${maxNs}]).`,
  );
}
