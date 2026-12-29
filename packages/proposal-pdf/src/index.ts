import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { ENGINEERING_DISCLAIMER, type Output } from "@india-solar/engine";

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 10, fontFamily: "Helvetica", color: "#111827" },
  h1: { fontSize: 18, marginBottom: 8, fontWeight: 700 },
  h2: { fontSize: 13, marginTop: 10, marginBottom: 4, fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.5, borderColor: "#e5e7eb", paddingVertical: 3 },
  box: { padding: 8, marginVertical: 6, backgroundColor: "#f3f4f6", borderRadius: 4 },
  warn: { padding: 6, marginVertical: 4, backgroundColor: "#fef3c7", fontSize: 9 },
  footer: { position: "absolute", bottom: 16, left: 28, right: 28, fontSize: 8, color: "#6b7280" },
});

const h = React.createElement;
const inr = (n: number) => `INR ${Math.round(n).toLocaleString("en-IN")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface BrandOpts { company?: string; rep?: string; customer?: string; }

export function SalesPackDoc({ output, brand }: { output: Output; brand?: BrandOpts }) {
  const title = brand?.company ?? "India Solar Sim";
  const warnText = output.meta.warnings.length > 0 ? output.meta.warnings.join(", ") : "None";
  return h(
    Document,
    { title: `${title} Sales Proposal` },
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, `${title} - Solar Proposal`),
      brand?.customer ? h(Text, null, `Prepared for: ${brand.customer}`) : null,
      h(View, { style: styles.box },
        h(Text, null, `System: ${output.layout.kwp} kWp (${output.layout.panels} x ${output.layout.panelW} W)`),
        h(Text, null, `Inverter: ${output.layout.inverterKva} kVA | Roof: ${output.layout.roofSqm.toFixed(1)} m2`),
        h(Text, null, `Annual Generation: ${output.generation.yearKwh} kWh (${output.generation.yieldPerKwp} kWh/kWp)`),
      ),
      h(Text, { style: styles.h2 }, "Invoice, GST & Subsidy"),
      h(View, { style: styles.row }, h(Text, null, "Pre-GST"), h(Text, null, inr(output.money.invoice.preGst))),
      h(View, { style: styles.row }, h(Text, null, `GST (${output.money.invoice.effectivePct}%)`), h(Text, null, inr(output.money.invoice.gst))),
      h(View, { style: styles.row }, h(Text, null, "Meter Fee"), h(Text, null, inr(output.money.invoice.meterFee))),
      h(View, { style: styles.row }, h(Text, null, "Gross Total"), h(Text, null, inr(output.money.invoice.gross))),
      h(View, { style: styles.row }, h(Text, null, "PM Surya Ghar CFA"), h(Text, null, inr(output.money.capex.cfa))),
      h(View, { style: styles.row }, h(Text, null, "State Top-Up"), h(Text, null, inr(output.money.capex.topup))),
      h(View, { style: styles.row }, h(Text, null, "Net Cost"), h(Text, null, inr(output.money.capex.net))),
      h(View, { style: styles.warn }, h(Text, null, `Warnings: ${warnText}`)),
      h(Text, { style: styles.footer }, `Tariff Citation: ${output.meta.tariffRef} | Vintage: ${output.meta.vintage} | ${ENGINEERING_DISCLAIMER}`),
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
      h(Text, { style: styles.footer }, `Tariff Citation: ${output.meta.tariffRef} | ${ENGINEERING_DISCLAIMER}`),
    ),
  );
}

export function EngineerPackDoc({ output }: { output: Output }) {
  return h(
    Document,
    { title: "Engineer Pack" },
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Engineer Pack (Page 1/3): Bill of Materials"),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(Text, { style: styles.h2 }, "Structural BOM"),
      ...output.bom.structural.map((it) =>
        h(View, { key: it.item, style: styles.row }, h(Text, null, `${it.item} (${it.spec})`), h(Text, null, `${it.qty} ${it.unit}`))
      ),
      h(Text, { style: styles.h2 }, "Electrical BOM"),
      ...output.bom.electrical.map((it) =>
        h(View, { key: it.item, style: styles.row }, h(Text, null, `${it.item} (${it.spec})`), h(Text, null, `${it.qty} ${it.unit}`))
      ),
      h(Text, { style: styles.footer }, `Total: ${inr(output.money.invoice.gross)} | Citation: ${output.meta.tariffRef} | Warnings: ${output.meta.warnings.join(",") || "None"} | ${output.bom.disclaimer}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Engineer Pack (Page 2/3): Single-Line Diagram"),
      h(View, { style: styles.box },
        h(Text, null, `PV Array: ${output.layout.kwp} kWp (${output.layout.strings} string(s) x ${output.layout.perString} panels, cold Voc ${output.layout.stringVoc} V)`),
        h(Text, null, `-> DCDB + Type-2 SPD -> ${output.layout.inverterKva} kVA Inverter -> ACDB + SPD -> Net Meter -> Grid`),
      ),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(Text, { style: styles.footer }, `Citation: ${output.meta.tariffRef} | ${output.bom.disclaimer}`),
    ),
    h(Page, { size: "A4", style: styles.page },
      h(Text, { style: styles.h1 }, "Engineer Pack (Page 3/3): Array Layout"),
      h(View, { style: styles.box },
        h(Text, null, `Grid: ${output.layout.rows} rows x ${output.layout.cols} cols (${output.layout.panels} panels)`),
        h(Text, null, `Footprint: ${output.layout.roofSqm.toFixed(1)} m2 (${output.layout.roofSqft.toFixed(0)} sqft)`),
      ),
      h(Text, { style: styles.warn }, output.bom.disclaimer),
      h(Text, { style: styles.footer }, `Citation: ${output.meta.tariffRef} | ${output.bom.disclaimer}`),
    ),
  );
}

export async function generateSalesPdf(output: Output, brand?: BrandOpts): Promise<Buffer> {
  return renderToBuffer(h(SalesPackDoc, { output, brand }) as unknown as React.ReactElement<DocumentProps>);
}

export async function generateEngineerPdf(output: Output): Promise<Buffer> {
  return renderToBuffer(h(EngineerPackDoc, { output }) as unknown as React.ReactElement<DocumentProps>);
}
