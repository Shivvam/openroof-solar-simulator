import {
  InputSchema,
  runRichSimulation,
  type DiscomPack,
  type Pincode,
  type RichSimulationResult,
} from "@india-solar/engine";

self.onmessage = (ev: MessageEvent<{ reqId: number; input: unknown; pack: DiscomPack; pincode: Pincode }>) => {
  try {
    const parsed = InputSchema.parse(ev.data.input);
    const result: RichSimulationResult = runRichSimulation({
      input: parsed,
      pack: ev.data.pack,
      pincode: ev.data.pincode,
    });
    self.postMessage({ reqId: ev.data.reqId, ok: true, result });
  } catch (err) {
    self.postMessage({ reqId: ev.data.reqId, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
