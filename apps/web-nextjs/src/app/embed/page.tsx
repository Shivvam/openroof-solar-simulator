import React from "react";
import { parseEmbedParams } from "../../lib/simulatorFlow.js";

export default async function EmbedPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v) qs.set(k, v);
  const cfg = parseEmbedParams(qs);
  return (
    <main data-theme={cfg.theme} data-lang={cfg.lang} data-mode={cfg.mode} style={{ padding: 12 }}>
      <h1>Solar Simulator ({cfg.city ?? cfg.state ?? "India"})</h1>
      <p>Powered by <a href="https://indiasolarsim.in">India Solar Sim</a></p>
    </main>
  );
}
