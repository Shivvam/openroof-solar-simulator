import { InputSchema, buildIndiaProposal, runRichSimulation } from "@india-solar/engine";
import { hasCompleteDiscomTariff, lookupDiscom } from "./fixtures.js";
import { resolvePincodeServer } from "./pincodeStore.js";
import { checkRateLimit, signStatelessPdfUrl } from "./rateLimit.js";
import { prepareTelemetryRequest } from "./privacy.js";

export const SIGN_SECRET = process.env.PROPOSAL_SECRET ?? "dev-only-secret-change-in-prod";

export function handleGetPincode(code: string): Response {
  if (!/^[1-9]\d{5}$/.test(code)) {
    return Response.json({ error: "INVALID_PINCODE" }, { status: 400 });
  }
  const pin = resolvePincodeServer(code);
  if (!pin) return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  return Response.json(pin, {
    status: 200,
    headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

export async function handlePostSimulate(req: Request): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`sim:${ip}`, 30)) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "INVALID_JSON" }, { status: 400 }); }
  const parsed = InputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const pin = resolvePincodeServer(parsed.data.location.pincode);
  const pack = lookupDiscom(parsed.data.location.discomId);
  if (!pin || !pack) return Response.json({ error: "UNKNOWN_LOCATION_OR_DISCOM" }, { status: 404 });
  if (!hasCompleteDiscomTariff(pack)) return Response.json({ error: "DISCOM_TARIFF_UNAVAILABLE", discomId: pack.id }, { status: 422 });
  const rich = runRichSimulation({ input: parsed.data, pack, pincode: pin });
  return Response.json(rich, { status: 200 });
}

export async function handlePostProposalGenerate(req: Request): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`prop:${ip}`, 5)) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "INVALID_JSON" }, { status: 400 }); }
  const parsed = InputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const pin = resolvePincodeServer(parsed.data.location.pincode);
  const pack = lookupDiscom(parsed.data.location.discomId);
  if (!pin || !pack) return Response.json({ error: "UNKNOWN_LOCATION_OR_DISCOM" }, { status: 404 });
  if (!hasCompleteDiscomTariff(pack)) return Response.json({ error: "DISCOM_TARIFF_UNAVAILABLE", discomId: pack.id }, { status: 422 });

  try {
    // Strip raw 35,040 interval arrays from signed URL payload for DPDP privacy & URL size limits
    const safeInput = {
      ...parsed.data,
      consumption: parsed.data.consumption.mode === "METER_FILE"
        ? { ...parsed.data.consumption, mode: "PRESET" as const, interval: undefined, preset: "AVG_300" as const }
        : parsed.data.consumption,
    };
    const payloadB64 = Buffer.from(JSON.stringify(safeInput)).toString("base64url");
    const id = `prop-${parsed.data.location.pincode}-${Date.now()}`;
    const signedUrl = signStatelessPdfUrl(id, payloadB64, "sales", SIGN_SECRET, 900);
    const engineerSignedUrl = signStatelessPdfUrl(id, payloadB64, "engineer", SIGN_SECRET, 900);
    const output = buildIndiaProposal({ input: parsed.data, pack, pincode: pin });
    return Response.json({
      id,
      signedUrl,
      engineerSignedUrl,
      whatsappUrl: output.artifacts.whatsappUrl,
      expiresInSec: 900,
    }, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return Response.json({ error: msg || "PROPOSAL_GENERATION_FAILED" }, { status: 500 });
  }
}

export async function handlePostTelemetry(req: Request): Promise<Response> {
  let body: { optIn?: boolean; intervals?: number[]; dates?: string[]; consumerNumber?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "INVALID_JSON" }, { status: 400 }); }
  const prepared = prepareTelemetryRequest({ optIn: Boolean(body.optIn), intervals: body.intervals, dates: body.dates, consumerNumber: body.consumerNumber });
  if (!prepared.send) return Response.json({ accepted: false, reason: "OPT_IN_REQUIRED" }, { status: 200 });
  return Response.json({ accepted: true, length: prepared.body!.profile.length }, { status: 200 });
}
