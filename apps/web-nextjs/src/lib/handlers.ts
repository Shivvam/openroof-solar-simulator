import { InputSchema, buildIndiaProposal } from "@india-solar/engine";
import { lookupDiscom, lookupPincode } from "./fixtures.js";
import { checkRateLimit, signProposalUrl } from "./rateLimit.js";
import { prepareTelemetryRequest } from "./privacy.js";

const SIGN_SECRET = process.env.PROPOSAL_SECRET ?? "dev-only-secret-change-in-prod";

export function handleGetPincode(code: string): Response {
  if (!/^[1-9]\d{5}$/.test(code)) {
    return Response.json({ error: "INVALID_PINCODE" }, { status: 400 });
  }
  const pin = lookupPincode(code);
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
  const pin = lookupPincode(parsed.data.location.pincode);
  const pack = lookupDiscom(parsed.data.location.discomId);
  if (!pin || !pack) return Response.json({ error: "UNKNOWN_LOCATION_OR_DISCOM" }, { status: 404 });
  const output = buildIndiaProposal({ input: parsed.data, pack, pincode: pin });
  return Response.json(output, { status: 200 });
}

export async function handlePostProposalGenerate(req: Request): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`prop:${ip}`, 5)) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "INVALID_JSON" }, { status: 400 }); }
  const parsed = InputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "INVALID_INPUT" }, { status: 400 });
  const id = `prop-${parsed.data.location.pincode}-${Date.now()}`;
  return Response.json({ id, signedUrl: signProposalUrl(id, SIGN_SECRET, 900) }, { status: 200 });
}

export async function handlePostTelemetry(req: Request): Promise<Response> {
  let body: { optIn?: boolean; intervals?: number[]; dates?: string[]; consumerNumber?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "INVALID_JSON" }, { status: 400 }); }
  const prepared = prepareTelemetryRequest({ optIn: Boolean(body.optIn), intervals: body.intervals, dates: body.dates, consumerNumber: body.consumerNumber });
  if (!prepared.send) return Response.json({ accepted: false, reason: "OPT_IN_REQUIRED" }, { status: 200 });
  return Response.json({ accepted: true, length: prepared.body!.profile.length }, { status: 200 });
}
