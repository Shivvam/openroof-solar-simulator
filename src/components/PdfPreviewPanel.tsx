"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { humanizeWarning, type InputRaw } from "@india-solar/engine";

interface PdfResult {
  salesUrl: string;
  engUrl: string;
  inputKey: string;
}

export function PdfPreviewPanel({
  input,
  kwp,
  batKwh,
  topology,
  refreshKey = 0,
}: {
  input: InputRaw;
  kwp: number;
  batKwh: number;
  topology: string;
  refreshKey?: number;
}) {
  const [pack, setPack] = useState<"sales" | "engineer">("sales");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pdf, setPdf] = useState<PdfResult | null>(null);
  const autoLoadedRef = useRef(false);
  const lastRefreshRef = useRef(refreshKey);

  const inputKey = JSON.stringify(input);
  const isStale = pdf !== null && pdf.inputKey !== inputKey;

  const generate = useCallback(async (payload: InputRaw, key: string) => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/proposal/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get("content-type") ?? "";
      let json: { error?: string; signedUrl?: string; engineerSignedUrl?: string } | null = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        const isHtml = /^\s*<!doctype|^\s*<html/i.test(text);
        throw new Error(
          isHtml
            ? `Server returned an unexpected HTML response (HTTP ${res.status}). Please retry or restart the dev server.`
            : (text.slice(0, 160).trim() || `HTTP ${res.status}`),
        );
      }
      if (!res.ok || !json?.signedUrl || !json?.engineerSignedUrl) {
        throw new Error(json?.error ?? `HTTP ${res.status}`);
      }
      setPdf({ salesUrl: json.signedUrl, engUrl: json.engineerSignedUrl, inputKey: key });
    } catch (e) {
      setErr(humanizeWarning(e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-generate once when results & PDF section first mounts
  useEffect(() => {
    if (autoLoadedRef.current) return;
    autoLoadedRef.current = true;
    void generate(input, inputKey);
  }, [generate, input, inputKey]);

  // Immediately refresh PDF whenever user selects a card under "Solar + BESS design suggestions & pricing"
  useEffect(() => {
    if (refreshKey === lastRefreshRef.current) return;
    lastRefreshRef.current = refreshKey;
    void generate(input, inputKey);
  }, [refreshKey, generate, input, inputKey]);

  const activeUrl = pdf ? (pack === "sales" ? pdf.salesUrl : pdf.engUrl) : null;
  const consumerName = input.epc?.customer?.trim();
  const proposalKind = topology === "ON_GRID" ? "Solar Proposal" : "Solar + BESS Proposal";
  const filename = `${kwp.toFixed(1)}kW-${topology === "ON_GRID" ? "solar" : `${batKwh}kWh-bess`}-${pack}.pdf`;

  return (
    <div className="card" id="proposal-pdf">
      <div className="pdf-toolbar">
        <div>
          <h3 style={{ margin: 0 }}>{proposalKind} PDF preview &amp; download</h3>
          <p className="small muted" style={{ margin: "3px 0 0" }}>
            {consumerName ? <>Prepared for <strong>{consumerName}</strong> · </> : null}
            {topology === "ON_GRID" ? `${kwp.toFixed(1)} kW On-Grid` : `${kwp.toFixed(1)} kW Solar + ${batKwh} kWh LFP BESS`} · Dual-pack A4 proposal
          </p>
        </div>
        <div className="row-wrap">
          <div className="seg seg-compact" style={{ width: "auto" }} role="group" aria-label="PDF pack">
            <button type="button" className={`seg-btn ${pack === "sales" ? "active" : ""}`} onClick={() => setPack("sales")}>
              Sales Pack
            </button>
            <button type="button" className={`seg-btn ${pack === "engineer" ? "active" : ""}`} onClick={() => setPack("engineer")}>
              Engineer Pack
            </button>
          </div>
          {isStale && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void generate(input, inputKey)} disabled={loading}>
              {loading ? "Refreshing…" : "Refresh PDF"}
            </button>
          )}
          {!pdf && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void generate(input, inputKey)} disabled={loading}>
              {loading ? "Generating…" : "Generate PDF"}
            </button>
          )}
          {activeUrl && (
            <>
              <a className="btn btn-sm btn-primary" href={activeUrl} download={filename}>Download PDF</a>
              <a className="btn btn-sm" href={activeUrl} target="_blank" rel="noreferrer">Open tab ↗</a>
            </>
          )}
        </div>
      </div>

      {loading && activeUrl && (
        <div className="small muted mt-1">Refreshing PDF for the selected design…</div>
      )}
      {!loading && isStale && (
        <div className="alert mt-1">
          Inputs changed since this preview was generated. Click <strong>Refresh PDF</strong> to update the document.
        </div>
      )}
      {err && <div className="alert alert-error mt-1">Could not generate PDF: {err}</div>}

      <div className="mt-2">
        {loading && !activeUrl && (
          <div className="pdf-placeholder" role="status" aria-live="polite">
            <span className="mono small">Preparing {pack === "sales" ? "Sales Pack" : "Engineer Pack"} A4 PDF…</span>
            <div className="skel-bar w-lg" />
            <div className="skel-bar w-md" />
            <div className="skel-box" />
            <div className="skel-bar" />
            <div className="skel-bar w-lg" />
          </div>
        )}
        {activeUrl && (
          <iframe
            key={activeUrl}
            src={activeUrl}
            className="pdf-frame"
            title={`${pack === "sales" ? "Sales" : "Engineer"} proposal PDF preview`}
          />
        )}
      </div>
    </div>
  );
}
