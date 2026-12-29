"use client";
import { useEffect, useRef, useState } from "react";
import {
  InputSchema,
  runRichSimulation,
  type DiscomPack,
  type InputRaw,
  type Pincode,
  type RichSimulationResult,
} from "@india-solar/engine";

export function useIndiaSimulator(
  rawInput: InputRaw,
  pack: DiscomPack | null,
  pincode: Pincode | null,
  enabled = true,
) {
  const [result, setResult] = useState<RichSimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (typeof Worker === "undefined") return;
    try {
      const w = new Worker(new URL("../workers/indiaSim.worker.ts", import.meta.url), { type: "module" });
      workerRef.current = w;
      w.onmessage = (ev: MessageEvent<{ reqId: number; ok: boolean; result?: RichSimulationResult; error?: string }>) => {
        if (ev.data.reqId !== seqRef.current) return;
        setRunning(false);
        if (ev.data.ok && ev.data.result) {
          setResult(ev.data.result);
          setError(null);
        } else {
          setError(ev.data.error ?? "SIMULATION_ERROR");
        }
      };
      return () => {
        w.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
    }
  }, []);

  const inputKey = JSON.stringify(rawInput);

  useEffect(() => {
    if (!enabled || !pack || !pincode) return;
    const reqId = ++seqRef.current;
    const parsed = InputSchema.safeParse(rawInput);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "INVALID_INPUT");
      return;
    }
    setRunning(true);
    setError(null);

    if (workerRef.current) {
      workerRef.current.postMessage({ reqId, input: parsed.data, pack, pincode });
      return;
    }

    const timer = window.setTimeout(() => {
      if (reqId !== seqRef.current) return;
      try {
        const res = runRichSimulation({ input: parsed.data, pack, pincode });
        setResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setRunning(false);
      }
    }, 10);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey, pack?.id, pincode?.pincode, enabled]);

  return { result, error, running };
}
