import React from "react";
import { RoofArrayCanvas } from "../components/RoofArrayCanvas.js";

export default function HomePage() {
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 16 }}>
      <h1>India Solar Sim</h1>
      <p>Rooftop solar, battery, PM Surya Ghar subsidy, GST, and DISCOM tariff simulator.</p>
      <RoofArrayCanvas kwp={3} panelW={550} />
    </main>
  );
}
