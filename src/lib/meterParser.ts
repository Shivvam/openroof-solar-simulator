import { TOTAL_STEPS } from "@india-solar/engine";

/**
 * Browser-only smart meter parser (DISCOM 15/30-min CSV or Green Button XML).
 * Runs strictly in-memory in the client; no data leaves the browser unless user opts in.
 */
export function parseMeterFileLocally(rawText: string, fileName = ""): {
  ok: boolean;
  intervals: number[];
  sourceFormat: "CSV" | "GREEN_BUTTON_XML";
  originalCount: number;
  error?: string;
} {
  const trimmed = rawText.trim();
  const isXml = fileName.toLowerCase().endsWith(".xml") || trimmed.startsWith("<");
  const values: number[] = [];

  if (isXml) {
    const matches = trimmed.matchAll(/<value>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/value>/gi);
    for (const m of matches) {
      const num = Number(m[1]);
      if (Number.isFinite(num) && num >= 0) values.push(num > 100 ? num / 1000 : num);
    }
  } else {
    for (const line of trimmed.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || /^#/.test(t)) continue;
      const parts = t.split(/[,;\t]/).map((s) => s.trim());
      const numToken = [...parts].reverse().find((p) => /^[0-9]+(?:\.[0-9]+)?$/.test(p));
      if (numToken !== undefined) {
        const num = Number(numToken);
        if (Number.isFinite(num) && num >= 0) values.push(num);
      }
    }
  }

  if (values.length === 0) {
    return {
      ok: false,
      intervals: [],
      sourceFormat: isXml ? "GREEN_BUTTON_XML" : "CSV",
      originalCount: 0,
      error: "No numeric kWh interval readings found.",
    };
  }

  // Tile/resample to exactly 35,040 15-minute steps
  const intervals = new Array<number>(TOTAL_STEPS);
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const srcIdx = values.length === TOTAL_STEPS ? i : i % values.length;
    intervals[i] = Number(values[srcIdx].toFixed(4));
  }

  return {
    ok: true,
    intervals,
    sourceFormat: isXml ? "GREEN_BUTTON_XML" : "CSV",
    originalCount: values.length,
  };
}
