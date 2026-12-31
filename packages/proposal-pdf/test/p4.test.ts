import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import {
  InputSchema,
  DiscomPackSchema,
  PincodeSchema,
  buildIndiaProposal,
  calcEpcSplit,
  planStrings,
  OutputSchema,
  ENGINEERING_DISCLAIMER,
} from "@india-solar/engine";
import { generateSalesPdf, generateEngineerPdf } from "../src/index.js";

const ROOT = path.resolve(__dirname, "../../..");
const mpmk = DiscomPackSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/discom-mpmkvvcl.json"), "utf8")));
const bhopal = PincodeSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/pincode-462016.json"), "utf8")));

function extractPdfInfo(buf: Buffer): { pages: number; text: string } {
  const raw = buf.toString("latin1");
  const pageMatches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  const pages = pageMatches ? pageMatches.length : 0;
  const parts: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    try {
      const s = zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1");
      // Decode PDF hex TJ strings: [<4142> 20 <43>] TJ -> ABC
      const tjMatches = s.match(/\[[^\]]*\]\s*TJ/g) ?? [];
      for (const tj of tjMatches) {
        const hexes = tj.match(/<([0-9A-Fa-f]+)>/g) ?? [];
        parts.push(hexes.map((h) => Buffer.from(h.slice(1, -1), "hex").toString("latin1")).join(""));
      }
      parts.push(s);
    } catch { /* non-flate stream */ }
  }
  return { pages, text: parts.join(" ") };
}

const mkInp = (model: "CAPEX" | "OPEX" | "BOTH") =>
  InputSchema.parse({
    persona: "EPC_PRO",
    asOf: "2027-01-15",
    location: { pincode: "462016", state: "MP", city: "Bhopal", discomId: "MPMKVVCL" },
    solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID" },
    finance: { model },
  });

describe("P4 proposal, BOM, PDF", () => {
  it("P4-EPC: 1000000 -> 500000/120000/250000/130000", () => {
    const s = calcEpcSplit(1_000_000);
    expect(s.modules).toBe(500_000);
    expect(s.inverters).toBe(120_000);
    expect(s.structure).toBe(250_000);
    expect(s.margin).toBe(130_000);
  });

  it("P4-SCHEMA: output validates for CAPEX, OPEX, BOTH", () => {
    for (const model of ["CAPEX", "OPEX", "BOTH"] as const) {
      const out = buildIndiaProposal({ input: mkInp(model), pack: mpmk, pincode: bhopal });
      expect(OutputSchema.safeParse(out).success).toBe(true);
    }
  });

  it("P4-BOM: module qty = panel count; all qty >0", () => {
    const out = buildIndiaProposal({ input: mkInp("CAPEX"), pack: mpmk, pincode: bhopal });
    const modItem = out.bom.structural.find((i) => i.item === "PV Modules");
    expect(modItem?.qty).toBe(out.layout.panels);
    for (const it of [...out.bom.structural, ...out.bom.electrical]) expect(it.qty).toBeGreaterThan(0);
  });

  it("P4-STR: each string inside inverter window, else error STRING_WINDOW", () => {
    const ok = planStrings(6, 550, 3.3);
    expect(ok.coldVoc).toBeLessThanOrEqual(550);
    expect(ok.hotVmp).toBeGreaterThanOrEqual(100);
    expect(() => planStrings(1, 550, 3)).toThrow(/STRING_WINDOW/);
  });

  it("P4-PDF: both PDFs parse; contain total, citation, warnings, disclaimer; page limits hold", async () => {
    const out = buildIndiaProposal({ input: mkInp("BOTH"), pack: mpmk, pincode: bhopal });
    const sales = extractPdfInfo(await generateSalesPdf(out, { company: "SunTest EPC" }));
    const eng = extractPdfInfo(await generateEngineerPdf(out));
    expect(sales.pages).toBeGreaterThanOrEqual(1);
    expect(sales.pages).toBeLessThanOrEqual(12);
    expect(eng.pages).toBe(3);
    const totalStr = Math.round(out.money.invoice.gross).toLocaleString("en-IN");
    for (const doc of [sales, eng]) {
      expect(doc.text).toContain(out.meta.tariffRef);
      expect(doc.text).toContain("Preliminary");
      expect(doc.text).toContain(totalStr);
      expect(doc.text).toContain("Warnings");
    }
    expect(out.bom.disclaimer).toBe(ENGINEERING_DISCLAIMER);
  });

  it("P4-CUSTOMER: consumer name is optional in both Sales and Engineer PDFs", async () => {
    const out = buildIndiaProposal({ input: mkInp("CAPEX"), pack: mpmk, pincode: bhopal });
    const salesBlank = extractPdfInfo(await generateSalesPdf(out, { customer: "   " }));
    const engBlank = extractPdfInfo(await generateEngineerPdf(out));
    expect(salesBlank.text).not.toContain("Prepared for:");
    expect(engBlank.text).not.toContain("Prepared for:");

    const salesNamed = extractPdfInfo(await generateSalesPdf(out, { customer: "Rajesh Sharma" }));
    const engNamed = extractPdfInfo(await generateEngineerPdf(out, { customer: "Rajesh Sharma" }));
    expect(salesNamed.text).toContain("Prepared for: Rajesh Sharma");
    expect(engNamed.text).toContain("Prepared for: Rajesh Sharma");
  });

  it("P4-TIME: both PDFs <10 s", async () => {
    const out = buildIndiaProposal({ input: mkInp("CAPEX"), pack: mpmk, pincode: bhopal });
    const t0 = performance.now();
    await generateSalesPdf(out);
    await generateEngineerPdf(out);
    expect(performance.now() - t0).toBeLessThan(10_000);
  });
});
