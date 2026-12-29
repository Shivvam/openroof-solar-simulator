import React from "react";
import { parseEmbedParams } from "../../lib/simulatorFlow.js";
import { EmbedHeightReporter } from "../../components/EmbedHeightReporter.js";
import { SolarSimulatorApp } from "../../components/SolarSimulatorApp.js";

export default async function EmbedPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v) qs.set(k, v);
  const cfg = parseEmbedParams(qs);

  return (
    <EmbedHeightReporter>
      <main
        data-theme={cfg.theme}
        data-lang={cfg.lang}
        data-mode={cfg.mode}
        style={{
          padding: 12,
          background: cfg.theme === "dark" ? "#0f172a" : "#ffffff",
          color: cfg.theme === "dark" ? "#f8fafc" : "#0f172a",
        }}
      >
        <div className="row-between mb-1">
          <h1 style={{ fontSize: "1.15rem", margin: 0 }}>
            {cfg.lang === "hi" ? "सोलर सिम्युलेटर" : "Solar Simulator"} ({cfg.city ?? cfg.state ?? "India"})
          </h1>
          <span className="small muted">
            Powered by <a href="https://indiasolarsim.in" target="_blank" rel="noreferrer">India Solar Sim</a>
          </span>
        </div>
        <SolarSimulatorApp
          initialPincode={cfg.pincode ?? "462016"}
          initialDiscomId={cfg.discom}
          initialMode={cfg.mode ?? "homeowner"}
          compact
        />
      </main>
    </EmbedHeightReporter>
  );
}
