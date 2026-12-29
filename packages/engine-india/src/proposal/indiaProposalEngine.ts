import { CONSTANTS, MONTH_DAYS, STEPS_PER_DAY } from "../constants.js";
import { OutputSchema, type BomItem, type Input, type Output } from "../contracts.js";
import { encodeInputToUrl, type DiscomPack, type Pincode } from "../contracts-extra.js";
import { sizeIndiaArray } from "../sizing/indiaArraySizer.js";
import { runIndiaPvModel } from "../pv/indiaPvModel.js";
import { runIndiaLoadModel, resolveMonthlyKwh } from "../load/indiaLoadModel.js";
import { runIndiaDispatch } from "../battery/indiaBatteryDispatch.js";
import { calcAnnualBill } from "../billing/indiaBillingEngine.js";
import { runIndiaCashflow } from "../finance/indiaCashflowEngine.js";
import { sweepBatteries } from "../compare/compareIndiaScenarios.js";
import electricalCatalog from "../../../../data/catalog/electrical.json" with { type: "json" };

export const ENGINEERING_DISCLAIMER =
  "Preliminary; needs on-site survey for wind load, shading, final design.";

export function calcEpcSplit(preGst: number, contingencyPct = CONSTANTS.contingencyPct) {
  const s = CONSTANTS.epcSplitPct;
  return {
    modules: Math.round((preGst * s.modules) / 100),
    inverters: Math.round((preGst * s.inverters) / 100),
    structure: Math.round((preGst * s.structureCablingCivil) / 100),
    margin: Math.round((preGst * s.epcMargin) / 100),
    contingency: Math.round((preGst * contingencyPct) / 100),
  };
}

export interface StringPlan {
  inverterKva: number;
  strings: number;
  perString: number;
  coldVoc: number;
  hotVmp: number;
}

export function planStrings(panels: number, panelW: number, kwp: number, minTempC = 5, maxCellC = 65): StringPlan {
  const mods = electricalCatalog.modules as Record<string, { voc: number; vmp: number }>;
  const mod = mods[String(panelW)];
  if (!mod) throw new Error(`STRING_WINDOW: unknown module wattage ${panelW}`);
  const inv = electricalCatalog.inverters.find((x) => x.kva >= kwp * 0.9)
    ?? electricalCatalog.inverters[electricalCatalog.inverters.length - 1];

  const coldVocMod = mod.voc * (1 + (-0.0028) * (minTempC - 25));
  const hotVmpMod = mod.vmp * (1 + (-0.0038) * (maxCellC - 25));
  const maxPerString = Math.floor(inv.maxVdc / coldVocMod);
  const minPerString = Math.ceil(inv.mpptMinVdc / hotVmpMod);

  let strings = Math.max(1, Math.ceil(panels / Math.max(1, maxPerString)));
  let perString = panels > 0 ? Math.ceil(panels / strings) : 0;

  while (perString < minPerString && strings > 1) {
    strings--;
    perString = Math.ceil(panels / strings);
  }
  const coldVoc = Number((perString * coldVocMod).toFixed(1));
  const hotVmp = Number((perString * hotVmpMod).toFixed(1));

  if (panels > 0 && (coldVoc > inv.maxVdc || hotVmp < inv.mpptMinVdc)) {
    throw new Error(`STRING_WINDOW: ${perString}x${panelW}W gives cold Voc=${coldVoc}V / hot Vmp=${hotVmp}V outside [${inv.mpptMinVdc}..${inv.maxVdc}V]`);
  }
  return { inverterKva: inv.kva, strings, perString, coldVoc, hotVmp };
}

export function buildBom(panels: number, panelW: number, kwp: number, sp: StringPlan, rows: number): { structural: BomItem[]; electrical: BomItem[] } {
  const structural: BomItem[] = [
    { item: "PV Modules", spec: `${panelW} Wp Mono PERC/TOPCon`, qty: Math.max(1, panels), unit: "nos" },
    { item: "Mounting Rails", spec: "80 µm hot-dip GI / Al, wind-rated", qty: Math.max(2, rows * 2), unit: "lengths" },
    { item: "Mid Clamps", spec: "SS304 anodized", qty: Math.max(1, panels * 2), unit: "nos" },
    { item: "End Clamps", spec: "SS304 anodized", qty: Math.max(4, rows * 4), unit: "nos" },
    { item: "Front/Rear Legs", spec: "80 µm hot-dip GI, wind-rated", qty: Math.max(4, rows * 4), unit: "sets" },
  ];
  const electrical: BomItem[] = [
    { item: "Solar Inverter", spec: `${sp.inverterKva} kVA grid/hybrid`, qty: 1, unit: "nos" },
    { item: "DCDB + SPD", spec: "Type-2 SPD, MCB, fuse per string", qty: 1, unit: "nos" },
    { item: "ACDB + SPD", spec: "Type-2 SPD, isolator/MCB", qty: 1, unit: "nos" },
    { item: "DC Solar Cable", spec: "4 sq.mm UV-resistant copper", qty: Math.max(20, sp.strings * 25), unit: "m" },
    { item: "AC Cable", spec: "Armoured Cu/Al per inverter kVA", qty: Math.max(15, Math.round(10 + kwp * 2)), unit: "m" },
    { item: "Earthing Kit", spec: "Copper-bonded rod + compound", qty: 3, unit: "sets" },
    { item: "Lightning Arrester", spec: "Conventional / ESE rooftop", qty: 1, unit: "nos" },
  ];
  return { structural, electrical };
}

export function renderSldSvg(sp: StringPlan, kwp: number, batteryKwh: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 160" font-family="sans-serif" font-size="11">
  <rect x="10" y="30" width="120" height="80" fill="#fef3c7" stroke="#92400e"/>
  <text x="70" y="65" text-anchor="middle">PV Array ${kwp} kWp</text>
  <text x="70" y="82" text-anchor="middle">${sp.strings}x${sp.perString} (${sp.coldVoc}V)</text>
  <line x1="130" y1="70" x2="180" y2="70" stroke="#111" stroke-width="2"/>
  <rect x="180" y="45" width="75" height="50" fill="#e0f2fe" stroke="#0369a1"/>
  <text x="217" y="74" text-anchor="middle">DCDB+SPD</text>
  <line x1="255" y1="70" x2="300" y2="70" stroke="#111" stroke-width="2"/>
  <rect x="300" y="35" width="110" height="70" fill="#dcfce7" stroke="#166534"/>
  <text x="355" y="66" text-anchor="middle">${sp.inverterKva} kVA Inv</text>
  <text x="355" y="84" text-anchor="middle">${batteryKwh > 0 ? `+ ${batteryKwh} kWh Bat` : "On-Grid"}</text>
  <line x1="410" y1="70" x2="460" y2="70" stroke="#111" stroke-width="2"/>
  <rect x="460" y="45" width="75" height="50" fill="#fee2e2" stroke="#991b1b"/>
  <text x="497" y="74" text-anchor="middle">ACDB+SPD</text>
  <line x1="535" y1="70" x2="575" y2="70" stroke="#111" stroke-width="2"/>
  <circle cx="600" cy="70" r="24" fill="#f3f4f6" stroke="#374151"/>
  <text x="600" y="74" text-anchor="middle">Grid</text>
  <text x="320" y="145" text-anchor="middle" font-size="10" fill="#555">${ENGINEERING_DISCLAIMER}</text>
</svg>`;
}

export function renderLayoutSvg(rows: number, cols: number, panels: number): string {
  const rects: string[] = [];
  let drawn = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols && drawn < panels; c++) {
      rects.push(`<rect x="${12 + c * 36}" y="${12 + r * 54}" width="32" height="48" fill="#1d4ed8" stroke="#eff6ff" rx="2"/>`);
      drawn++;
    }
  }
  const w = Math.max(200, cols * 36 + 24);
  const h = Math.max(120, rows * 54 + 40);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${rects.join("")}<text x="${w / 2}" y="${h - 10}" text-anchor="middle" font-size="10" fill="#555">${ENGINEERING_DISCLAIMER}</text></svg>`;
}

function monthlySum(arr: Float64Array): number[] {
  const out = new Array<number>(12).fill(0);
  let d0 = 0;
  for (let m = 0; m < 12; m++) {
    const from = d0 * STEPS_PER_DAY;
    const to = (d0 + MONTH_DAYS[m]) * STEPS_PER_DAY;
    for (let i = from; i < to; i++) out[m] += arr[i];
    d0 += MONTH_DAYS[m];
  }
  return out;
}

export function buildIndiaProposal(params: { input: Input; pack: DiscomPack; pincode: Pincode; baseUrl?: string }): Output {
  const { input, pack, pincode } = params;
  const monthlyKwh = resolveMonthlyKwh(input, pack);
  const sz = sizeIndiaArray({
    mode: input.solar.sizing,
    monthlyKwh,
    offsetPct: input.solar.offsetPct,
    psh: pincode.sunHours ?? 5,
    kwp: input.solar.kwp,
    panels: input.solar.panels,
    panelW: input.solar.panelW,
    roofMult: input.solar.roofMult,
  });
  const pv = runIndiaPvModel({
    kwp: sz.kwp, monthGhi: pincode.monthGhi, monthTempC: pincode.monthTempC,
    climate: pincode.climate, cleaning: input.solar.cleaning,
    shadePct: input.solar.shadePct, wiringPct: input.solar.wiringPct,
    facing: input.solar.facing, tech: input.solar.tech,
  });
  const ld = runIndiaLoadModel(input, pack, pv.stepKwh);
  const batKwh = input.solar.topology === "ON_GRID" ? 0 : (input.battery.kwh ?? 5.12);
  const disp = runIndiaDispatch({
    pv: pv.stepKwh, load: ld.totalStepKwh, criticalLoad: ld.criticalStepKwh,
    gridUp: ld.gridUp, topology: input.solar.topology, batteryKwh: batKwh,
    chemistry: input.battery.chemistry, strategy: input.battery.strategy, reservePct: input.battery.reservePct,
  });
  const baseDisp = runIndiaDispatch({
    pv: new Float64Array(pv.stepKwh.length), load: ld.totalStepKwh,
    criticalLoad: ld.criticalStepKwh, gridUp: ld.gridUp, topology: "ON_GRID", batteryKwh: 0,
  });

  const billBase = calcAnnualBill({ pack, phase: input.connection.phase, monthImp: monthlySum(baseDisp.imp), monthExp: monthlySum(baseDisp.exp) });
  const billSolar = calcAnnualBill({ pack, phase: input.connection.phase, monthImp: monthlySum(disp.imp), monthExp: monthlySum(disp.exp), monthGen: pv.monthKwh });
  const annualSaving = Math.max(0, billBase.totalInr - billSolar.totalInr);
  const avgRate = baseDisp.totals.imp > 0 ? billBase.totalInr / baseDisp.totals.imp : 7;

  const sweep = sweepBatteries({
    input, pack, pvStepKwh: pv.stepKwh, loadStepKwh: ld.totalStepKwh,
    criticalStepKwh: ld.criticalStepKwh, gridUp: ld.gridUp,
  });
  const batRow = sweep.find((r) => r.kwh === batKwh) ?? sweep[0];
  const cf = runIndiaCashflow({
    input, pack, kwp: sz.kwp, yearKwh: pv.yearKwh,
    annualSavingY1: annualSaving, discomAvgRate: avgRate,
    batteryAddInr: batRow.addInr, capexMult: pincode.capexMult,
  });

  const sp = planStrings(sz.panels, sz.panelW, sz.kwp);
  const bom = buildBom(sz.panels, sz.panelW, sz.kwp, sp, sz.rows);
  const outageLossPct = pv.yearKwh > 0 ? (disp.totals.curtailed / pv.yearKwh) * 100 : 0;
  const co2t25 = (pv.yearKwh * 25 * 0.71) / 1000;
  const token = encodeInputToUrl(input);
  const scenarioUrl = `${params.baseUrl ?? "https://indiasolarsim.in"}/?s=${token}`;

  const output: Output = {
    meta: {
      id: `sim-${pincode.pincode}-${sz.kwp}kw`,
      generatedAt: `${input.asOf}T00:00:00+05:30`,
      vintage: pack.meta?.vintage ?? CONSTANTS.vintage,
      tariffRef: pack.tariffRef,
      confidence: pack.meta?.confidence ?? "LOW",
      warnings: cf.warnings,
    },
    layout: {
      panels: sz.panels, panelW: sz.panelW, kwp: sz.kwp, inverterKva: sp.inverterKva,
      glassSqm: sz.glassSqm, roofSqm: sz.roofSqm, roofSqft: sz.roofSqft,
      strings: sp.strings, perString: sp.perString, stringVoc: sp.coldVoc,
      rows: sz.rows, cols: sz.cols,
    },
    generation: {
      yearKwh: Math.round(pv.yearKwh),
      yieldPerKwp: Math.round(pv.yieldPerKwp),
      pr: Number(pv.pr.toFixed(3)),
      monthKwh: pv.monthKwh.map((v) => Math.round(v)),
      lossPct: { ...pv.lossPct, outage: Number(outageLossPct.toFixed(2)) },
      trees: Math.round(co2t25 * 45),
      co2t25: Number(co2t25.toFixed(1)),
    },
    money: {
      invoice: {
        preGst: Math.round(cf.invoice.preGst), equipBase: Math.round(cf.invoice.equipBase),
        gst5: Math.round(cf.invoice.gst5), serviceBase: Math.round(cf.invoice.serviceBase),
        gst18: Math.round(cf.invoice.gst18), gst: Math.round(cf.invoice.gst),
        effectivePct: cf.invoice.effectivePct, meterFee: Math.round(cf.invoice.meterFee),
        gross: Math.round(cf.invoice.gross),
      },
      capex: {
        cfa: cf.subsidy.cfa, topup: cf.subsidy.topup, net: Math.round(cf.netCapex),
        paybackY: cf.paybackY ? Number(cf.paybackY.toFixed(2)) : null,
        irrPct: cf.irrPct ? Number(cf.irrPct.toFixed(2)) : null,
        npv: Math.round(cf.npv),
        roiX: cf.roiX ? Number(cf.roiX.toFixed(2)) : null,
        split: {
          energy: Math.round(Math.max(0, annualSaving - billSolar.annualExportCredit)),
          export: Math.round(billSolar.annualExportCredit),
          taxDep: Math.round(cf.taxDep),
          itc: Math.round(cf.itc),
        },
      },
      opex: {
        enabled: cf.opex.enabled, cfa: 0, ppaRate: cf.opex.ppaRate,
        discomRate: Number(cf.opex.discomRate.toFixed(2)),
        year1Saving: Math.round(cf.opex.year1Saving),
        tenureSaving: Math.round(cf.opex.tenureSaving),
      },
      battery: {
        included: batKwh > 0, chemistry: input.battery.chemistry, kwh: batKwh,
        addInr: batRow.addInr, outageHoursServed: batRow.outageHoursServed,
        verdictBill: batRow.verdictBill, verdictResilience: batRow.verdictResilience,
      },
      ...(input.persona === "EPC_PRO" ? { epc: calcEpcSplit(cf.invoice.preGst, input.epc?.contingencyPct) } : {}),
    },
    bom: { disclaimer: ENGINEERING_DISCLAIMER, ...bom },
    artifacts: {
      scenarioUrl,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(`Solar estimate ${sz.kwp} kWp in ${pincode.city}: ${scenarioUrl}`)}`,
    },
  };
  return OutputSchema.parse(output);
}
