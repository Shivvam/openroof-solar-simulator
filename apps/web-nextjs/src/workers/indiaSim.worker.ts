import { buildIndiaProposal, InputSchema, type DiscomPack, type Pincode } from "@india-solar/engine";

self.onmessage = (ev: MessageEvent<{ input: unknown; pack: DiscomPack; pincode: Pincode }>) => {
  try {
    const parsed = InputSchema.parse(ev.data.input);
    const output = buildIndiaProposal({ input: parsed, pack: ev.data.pack, pincode: ev.data.pincode });
    self.postMessage({ ok: true, output });
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
