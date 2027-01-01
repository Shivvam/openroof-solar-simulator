import type { Metadata } from "next";
import React from "react";
import { parseEmbedParams } from "../../lib/simulatorFlow.js";
import { SITE_URL } from "../../lib/seoData.js";
import { buildPageMetadata } from "../../lib/seoMeta.js";
import { EmbedHeightReporter } from "../../components/EmbedHeightReporter.js";
import { SolarSimulatorApp } from "../../components/SolarSimulatorApp.js";

export const metadata: Metadata = buildPageMetadata({
  title: "Embeddable Solar + BESS Simulator",
  description: "Interactive India rooftop solar and LFP battery simulator widget.",
  path: "/embed",
  robots: { index: false, follow: false },
});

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
        style={{ padding: "20px 18px 28px" }}
      >
        <div className="row-between" style={{ marginBottom: 18 }}>
          <div className="page-title-row">
            <h1 style={{ fontSize: "1.4rem" }}>
              {cfg.lang === "hi" ? "सोलर + BESS सिम्युलेटर" : "Solar + BESS simulator"}
            </h1>
            <span className="page-pill" style={{ fontSize: "0.78rem", padding: "4px 10px" }}>
              {cfg.city ?? cfg.state ?? "India"}
            </span>
          </div>
          <span className="small muted">
            Powered by <a href={SITE_URL} target="_blank" rel="noreferrer">OpenRoof</a>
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
