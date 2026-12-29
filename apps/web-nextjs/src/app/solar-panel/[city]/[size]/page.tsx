import React from "react";
import { buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { lookupDiscom, lookupPincode } from "../../../../lib/fixtures.js";

const VALID_SIZES = new Set(["2kw-price", "3kw-price", "5kw-price", "10kw-price"]);

export default async function CitySizePage({ params }: { params: Promise<{ city: string; size: string }> }) {
  const { city, size } = await params;
  if (!VALID_SIZES.has(size)) return <main><h1>404 - Invalid System Size</h1></main>;
  const kwp = Number(size.replace("kw-price", ""));
  const pin = lookupPincode("462016")!;
  const pack = lookupDiscom("MPMKVVCL")!;
  const out = buildIndiaProposal({
    input: InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: pin.pincode, state: pin.state, city: pin.city, discomId: pack.id },
      solar: { sizing: "KWP", kwp, panelW: 550, topology: "ON_GRID" },
    }),
    pack,
    pincode: pin,
  });
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 16 }}>
      <h1>{kwp} kW Solar Panel Price in {city}</h1>
      <p>
        A {kwp} kW on-grid solar rooftop system in {city} costs roughly ₹{out.money.invoice.gross.toLocaleString("en-IN")} including GST
        and about ₹{out.money.capex.net.toLocaleString("en-IN")} net after ₹{out.money.capex.cfa.toLocaleString("en-IN")} PM Surya Ghar CFA as of December 2026.
      </p>
      <table>
        <tbody>
          <tr><td>Gross incl. GST</td><td>₹{out.money.invoice.gross.toLocaleString("en-IN")}</td></tr>
          <tr><td>PM Surya Ghar CFA</td><td>₹{out.money.capex.cfa.toLocaleString("en-IN")}</td></tr>
          <tr><td>Net Payable</td><td>₹{out.money.capex.net.toLocaleString("en-IN")}</td></tr>
        </tbody>
      </table>
      <p>Source: {out.meta.tariffRef}</p>
    </main>
  );
}
