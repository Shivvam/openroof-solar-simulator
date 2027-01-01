import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { CONSTANTS, CONSTANTS_V2, ENGINEERING_DISCLAIMER, humanizeWarnings, type Output } from "@india-solar/engine";
import { buildBatterySpecSummary } from "./batteryDetails.js";
export { buildBatterySpecSummary } from "./batteryDetails.js";

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 10, fontFamily: "Helvetica", color: "#0a0a0a" },
  h1: { fontSize: 18, marginBottom: 8, fontWeight: 700 },
  h2: { fontSize: 13, marginTop: 10, marginBottom: 4, fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.5, borderColor: "#d4d4d8", paddingVertical: 3 },
  tblHead: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#0a0a0a", paddingVertical: 4, fontSize: 8.5, fontWeight: 700, backgroundColor: "#f4f4f5", paddingHorizontal: 4 },
  tblRow: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#e4e4e7", paddingVertical: 2.6, fontSize: 8.5, paddingHorizontal: 4 },
  tblRowBreakEven: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#0a0a0a", paddingVertical: 2.6, fontSize: 8.5, paddingHorizontal: 4, backgroundColor: "#e4e4e7", fontWeight: 700 },
  colYear: { width: "14%" },
  colAmt: { width: "30%", textAlign: "right" },
  colCum: { width: "32%", textAlign: "right" },
  colStatus: { width: "24%", textAlign: "right" },
  box: { padding: 8, marginVertical: 6, backgroundColor: "#f4f4f5", borderRadius: 4 },
  warn: { padding: 6, marginVertical: 4, backgroundColor: "#fafafa", borderLeftWidth: 2, borderColor: "#0a0a0a", fontSize: 9 },
  footer: { position: "absolute", bottom: 16, left: 28, right: 28, fontSize: 8, color: "#52525b" },
});

const h = React.createElement;
const inr = (n: number) => `INR ${Math.round(n).toLocaleString("en-IN")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const ESTIMATE_NOTICE = "Estimates use indicative tariffs & specs. Verify with your DISCOM before purchase.";

function formatProposalDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  const mon = MONTHS[Number(m[2]) - 1] ?? m[2];
  return `${m[3]} ${mon} ${m[1]}`;
}

export interface BrandOpts { company?: string; rep?: string; customer?: string; }

export function buildPayoutSchedule(output: Output) {
  const { years, degradationPct, tariffEscPct } = CONSTANTS.finance;
  const deg = degradationPct / 100;
  const esc = tariffEscPct / 100;
  const netCapex = output.money.capex.net;
  const y1Saving = Math.max(0, output.money.capex.split.energy + output.money.capex.split.export);
  const rows: Array<{ year: number; saving: number; cumulative: number; status: string; isBreakEven: boolean }> = [];
  let cum = -netCapex;
  let crossed = false;
  for (let y = 1; y <= years; y++) {
    const saving = Math.round(y1Saving * Math.pow(1 - deg, y - 1) * Math.pow(1 + esc, y - 1));
    cum += saving;
    const isBreakEven = !crossed && cum >= 0;
    if (isBreakEven) crossed = true;
    rows.push({
      year: y,
      saving,
      cumulative: Math.round(cum),
      status: cum >= 0 ? (isBreakEven ? "Payback yr" : "Paid back") : "Recovering",
      isBreakEven,
    });
  }
  return { rows, y1Saving, netCapex, years, degradationPct, tariffEscPct };
}

export function SalesPackDoc({ output, brand }: { output: Output; brand?: BrandOpts }) {
  const title = brand?.company ?? "OpenRoof";
  const customer = brand?.customer?.trim();
  const warnList = humanizeWarnings(output.meta.warnings);
  const payout = buildPayoutSchedule(output);
  const bess = buildBatterySpecSummary(output);
  const proposalDate = formatProposalDate(output.meta.generatedAt);
  const finalCum = payout.rows[payout.rows.length - 1]?.cumulative ?? 0;
  return h(
    Document,
    { title: `${title} ${bess.proposalKind}` },
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, `${title} - ${bess.proposalKind}`),
      h(Text, { style: { fontSize: 9, color: "#52525b", marginBottom: 4 } }, `Proposal Date: ${proposalDate}${customer ? ` | Prepared for: ${customer}` : ""}`),
      h(View, { style: styles.box },
        h(Text, null, `System: ${output.layout.kwp} kWp (${output.layout.panels} x ${output.layout.panelW} W)${bess.included ? ` + ${bess.kwh} kWh ${bess.chemistry} BESS` : ""}`),
        h(Text, null, `Inverter: ${output.layout.inverterKva} kVA | Roof: ${output.layout.roofSqm.toFixed(1)} m2`),
        h(Text, null, `Annual Generation: ${output.generation.yearKwh} kWh (${output.generation.yieldPerKwp} kWh/kWp)`),
      ),
      bess.included ? h(View, null,
        h(Text, { style: styles.h2 }, "Battery (BESS) Specifications, Pricing & Reference Models"),
        h(View, { style: styles.row }, h(Text, null, `${bess.chemistryLabel} (${bess.kwh} kWh)`), h(Text, null, `Usable ${bess.usableKwh} kWh (${bess.dodPct}% DoD)`)),
        h(View, { style: styles.row }, h(Text, null, "Performance & Life"), h(Text, null, `RTE ${bess.rtePct}% | ${bess.chargeC}C/${bess.dischargeC}C | ${bess.cycles} cycles | ~${bess.years} yrs`)),
        h(View, { style: styles.row }, h(Text, null, "Pack Price (pre-GST / +18% GST HSN 8507)"), h(Text, null, `${inr(bess.preGstPriceInr)} + ${inr(bess.gst18Inr)} = ${inr(bess.inclGstInr)}`)),
        h(View, { style: styles.row }, h(Text, null, "Annual Maint. / Subsidy"), h(Text, null, `${inr(bess.maintInrYr)}/yr | INR 0 (solar PV only)`)),
        ...bess.referenceModels.map((m) =>
          h(View, { key: m.brandModel, style: styles.row },
            h(Text, null, `Ref: ${m.brandModel} (${m.kwh} kWh)`),
            h(Text, null, `${inr(m.priceInr)} (${m.gstNote}, ${m.confidence})`),
          )
        ),
        h(Text, { style: { fontSize: 7.5, color: "#52525b", marginTop: 2 } }, "Reference models from data/catalog/prices.json. Confirm live OEM make/model, warranty & GST on final installer quote."),
      ) : null,
      h(Text, { style: styles.h2 }, "Invoice, GST & Subsidy"),
      h(View, { style: styles.row }, h(Text, null, "Pre-GST"), h(Text, null, inr(output.money.invoice.preGst))),
      h(View, { style: styles.row }, h(Text, null, `GST (${output.money.invoice.effectivePct}%)`), h(Text, null, inr(output.money.invoice.gst))),
      h(View, { style: styles.row }, h(Text, null, "Meter Fee"), h(Text, null, inr(output.money.invoice.meterFee))),
      h(View, { style: styles.row }, h(Text, null, "Gross Total"), h(Text, null, inr(output.money.invoice.gross))),
      h(View, { style: styles.row }, h(Text, null, "PM Surya Ghar Subsidy"), h(Text, null, inr(output.money.capex.cfa))),
      h(View, { style: styles.row }, h(Text, null, "State Top-Up"), h(Text, null, inr(output.money.capex.topup))),
      h(View, { style: styles.row }, h(Text, null, "Net Cost"), h(Text, null, inr(output.money.capex.net))),
      h(View, { style: styles.warn },
        h(Text, { style: { fontWeight: 700, marginBottom: 2 } }, "Warnings & Important Notes:"),
        ...(warnList.length > 0
          ? warnList.map((msg, i) => h(Text, { key: `w-${i}` }, `• ${msg}`))
          : [h(Text, { key: "w-none" }, "None")]),
      ),
      h(View, { style: styles.warn },
        h(Text, { style: { fontWeight: 700, marginBottom: 2 } }, "Policy, Tax & Data Basis (v2.0):"),
        h(Text, null, `CBIC Notif. 9/2025-IT(Rate): 70:30 solar composite (8.9%) | Battery HSN 8507: 18% GST | Subsidy basis: ${CONSTANTS_V2.cfa.cfaBasis} (solar PV only).`),
        h(Text, null, `JanSamarth loan cutoff: ${CONSTANTS_V2.scheme.janSamarthCutoffDate} | DBT payout lag: ${CONSTANTS_V2.scheme.dbtStatutoryDays}d statutory / ~${CONSTANTS_V2.scheme.dbtPracticalDays}d practical | CEA ${CONSTANTS_V2.emissions.ceaVintage.split(" ")[0]} (${CONSTANTS_V2.emissions.gridWeightedAvgKgPerKwh} kg/kWh).`),
        h(Text, null, "Modules: ALMM List-I modules / List-II cells (SKU-level DCR pending verification). Inverters: BIS CRS R# pending verification. Verify live DISCOM order before purchase."),
      ),
      h(View, { style: styles.warn }, h(Text, null, ESTIMATE_NOTICE)),
      h(Text, { style: styles.footer }, `Tariff Citation: ${output.meta.tariffRef} | Vintage: ${output.meta.vintage} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${ENGINEERING_DISCLAIMER}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h2 }, "Monthly Generation & Loss Breakdown"),
      ...output.generation.monthKwh.map((kwh, i) =>
        h(View, { key: MONTHS[i], style: styles.row }, h(Text, null, MONTHS[i]), h(Text, null, `${kwh} kWh`))
      ),
      h(Text, { style: styles.h2 }, "Losses (%)"),
      h(Text, null, `Temp: ${output.generation.lossPct.temperature.toFixed(1)}% | Soiling: ${output.generation.lossPct.soiling.toFixed(1)}% | Shading: ${output.generation.lossPct.shading.toFixed(1)}% | Wiring: ${output.generation.lossPct.wiring.toFixed(1)}% | Inverter: ${output.generation.lossPct.inverter.toFixed(1)}% | Outage: ${output.generation.lossPct.outage.toFixed(1)}%`),
      h(Text, { style: styles.h2 }, "25-Year Financial Summary"),
      h(Text, null, `CAPEX Payback: ${output.money.capex.paybackY ?? "N/A"} yrs | IRR: ${output.money.capex.irrPct ?? "N/A"}% | NPV: ${inr(output.money.capex.npv)}`),
      h(Text, null, `OPEX: ${output.money.opex.enabled ? `Enabled (PPA Rs ${output.money.opex.ppaRate}/kWh vs DISCOM Rs ${output.money.opex.discomRate}/kWh, CFA 0)` : "Not enabled"}`),
      h(Text, null, `Battery: ${output.money.battery.included ? `${output.money.battery.kwh} kWh ${output.money.battery.chemistry} (${output.money.battery.verdictBill})` : "None"}`),
      h(Text, { style: styles.footer }, `Tariff Citation: ${output.meta.tariffRef} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${ENGINEERING_DISCLAIMER}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Estimated Payout Period Table"),
      h(View, { style: styles.box },
        h(Text, null, `Net Upfront Cost: ${inr(payout.netCapex)} | Est. Payback: ${output.money.capex.paybackY ? `${output.money.capex.paybackY} yrs` : "N/A"} | Yr-1 Saving: ${inr(payout.y1Saving)}`),
        h(Text, null, `${payout.years}-Yr Cumulative Net Cashflow: ${inr(finalCum)} | Basis: ${payout.degradationPct}%/yr deg., ${payout.tariffEscPct}%/yr tariff esc.`),
      ),
      h(View, { style: styles.tblHead },
        h(Text, { style: styles.colYear }, "Year"),
        h(Text, { style: styles.colAmt }, "Est. Saving"),
        h(Text, { style: styles.colCum }, "Cumulative Net"),
        h(Text, { style: styles.colStatus }, "Status"),
      ),
      ...payout.rows.map((r) =>
        h(View, { key: `yr-${r.year}`, style: r.isBreakEven ? styles.tblRowBreakEven : styles.tblRow },
          h(Text, { style: styles.colYear }, `Year ${r.year}`),
          h(Text, { style: styles.colAmt }, inr(r.saving)),
          h(Text, { style: styles.colCum }, r.cumulative < 0 ? `-${inr(Math.abs(r.cumulative))}` : inr(r.cumulative)),
          h(Text, { style: styles.colStatus }, r.status),
        )
      ),
      h(View, { style: styles.warn }, h(Text, null, ESTIMATE_NOTICE)),
      h(Text, { style: styles.footer }, `Tariff Citation: ${output.meta.tariffRef} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${ENGINEERING_DISCLAIMER}`),
    ),
  );
}

export function EngineerPackDoc({ output, brand }: { output: Output; brand?: BrandOpts }) {
  const customer = brand?.customer?.trim();
  const warnList = humanizeWarnings(output.meta.warnings);
  const bess = buildBatterySpecSummary(output);
  const proposalDate = formatProposalDate(output.meta.generatedAt);
  return h(
    Document,
    { title: `Engineer Pack - ${bess.proposalKind}` },
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, `Engineer Pack - ${bess.proposalKind} (Page 1/3): BOM`),
      h(Text, { style: { fontSize: 9, color: "#52525b", marginBottom: 4 } }, `Proposal Date: ${proposalDate}${customer ? ` | Prepared for: ${customer}` : ""}`),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(View, { style: styles.warn },
        h(Text, { style: { fontWeight: 700, marginBottom: 2 } }, "Warnings & Important Notes:"),
        ...(warnList.length > 0
          ? warnList.map((msg, i) => h(Text, { key: `ew-${i}` }, `• ${msg}`))
          : [h(Text, { key: "ew-none" }, "None")]),
      ),
      h(Text, { style: styles.h2 }, "Structural BOM"),
      ...output.bom.structural.map((it) =>
        h(View, { key: it.item, style: styles.row }, h(Text, null, `${it.item} (${it.spec})`), h(Text, null, `${it.qty} ${it.unit}`))
      ),
      h(Text, { style: styles.h2 }, "Electrical BOM"),
      ...output.bom.electrical.map((it) =>
        h(View, { key: it.item, style: styles.row }, h(Text, null, `${it.item} (${it.spec})`), h(Text, null, `${it.qty} ${it.unit}`))
      ),
      bess.included ? h(View, null,
        h(Text, { style: styles.h2 }, "BESS Pack Specification & Reference Models"),
        h(View, { style: styles.row },
          h(Text, null, `${bess.chemistryLabel} (${bess.kwh} kWh, ${bess.dodPct}% DoD, ${bess.rtePct}% RTE, ${bess.cycles} cycles)`),
          h(Text, null, `${inr(bess.preGstPriceInr)} pre-GST`),
        ),
        ...bess.referenceModels.map((m) =>
          h(View, { key: `eb-${m.brandModel}`, style: styles.row },
            h(Text, null, `Ref: ${m.brandModel} (${m.kwh} kWh)`),
            h(Text, null, `${inr(m.priceInr)} (${m.gstNote})`),
          )
        ),
      ) : null,
      h(Text, { style: styles.footer }, `Total: ${inr(output.money.invoice.gross)} | Citation: ${output.meta.tariffRef} | Warnings: ${warnList.length > 0 ? `${warnList.length} note(s) above` : "None"} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${output.bom.disclaimer}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Engineer Pack (Page 2/3): Single-Line Diagram"),
      h(View, { style: styles.box },
        h(Text, null, `PV Array: ${output.layout.kwp} kWp (${output.layout.strings} string(s) x ${output.layout.perString} panels, cold Voc ${output.layout.stringVoc} V)`),
        h(Text, null, `-> DCDB + Type-2 SPD -> ${output.layout.inverterKva} kVA Inverter -> ACDB + SPD -> Net Meter -> Grid`),
      ),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(Text, { style: styles.footer }, `Citation: ${output.meta.tariffRef} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${output.bom.disclaimer}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Engineer Pack (Page 3/3): Array Layout"),
      h(View, { style: styles.box },
        h(Text, null, `Grid: ${output.layout.rows} rows x ${output.layout.cols} cols (${output.layout.panels} panels)`),
        h(Text, null, `Footprint: ${output.layout.roofSqm.toFixed(1)} m2 (${output.layout.roofSqft.toFixed(0)} sqft)`),
      ),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(Text, { style: styles.footer }, `Citation: ${output.meta.tariffRef} | ${ESTIMATE_NOTICE} | Proposal Date: ${proposalDate} | ${output.bom.disclaimer}`),
    ),
  );
}

export async function generateSalesPdf(output: Output, brand?: BrandOpts): Promise<Buffer> {
  return renderToBuffer(h(SalesPackDoc, { output, brand }) as unknown as React.ReactElement<DocumentProps>);
}

export async function generateEngineerPdf(output: Output, brand?: BrandOpts): Promise<Buffer> {
  return renderToBuffer(h(EngineerPackDoc, { output, brand }) as unknown as React.ReactElement<DocumentProps>);
}
