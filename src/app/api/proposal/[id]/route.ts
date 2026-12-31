import { InputSchema, buildIndiaProposal } from "@india-solar/engine";
import { generateEngineerPdf, generateSalesPdf } from "@india-solar/proposal-pdf";
import { hasCompleteDiscomTariff, lookupDiscom } from "../../../../lib/fixtures.js";
import { resolvePincodeServer } from "../../../../lib/pincodeStore.js";
import { SIGN_SECRET } from "../../../../lib/handlers.js";
import { verifyStatelessPdfSig } from "../../../../lib/rateLimit.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const packType = url.searchParams.get("pack") === "engineer" ? "engineer" : "sales";
  const exp = Number(url.searchParams.get("exp") ?? "0");
  const payloadB64 = url.searchParams.get("p") ?? "";
  const sig = url.searchParams.get("sig") ?? "";

  if (!payloadB64 || !sig || !verifyStatelessPdfSig(id, payloadB64, packType, exp, sig, SIGN_SECRET)) {
    return Response.json({ error: "INVALID_OR_EXPIRED_SIGNATURE" }, { status: 403 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return Response.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  }
  const parsed = InputSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  }
  const pin = resolvePincodeServer(parsed.data.location.pincode);
  const pack = lookupDiscom(parsed.data.location.discomId);
  if (!pin || !pack) return Response.json({ error: "UNKNOWN_LOCATION_OR_DISCOM" }, { status: 404 });
  if (!hasCompleteDiscomTariff(pack)) return Response.json({ error: "DISCOM_TARIFF_UNAVAILABLE", discomId: pack.id }, { status: 422 });

  try {
    const output = buildIndiaProposal({ input: parsed.data, pack, pincode: pin });
    const brand = {
      company: parsed.data.epc?.company,
      rep: parsed.data.epc?.rep,
      customer: parsed.data.epc?.customer?.trim() || undefined,
    };
    const pdf = packType === "engineer"
      ? await generateEngineerPdf(output, brand)
      : await generateSalesPdf(output, brand);

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${id}-${packType}.pdf"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[api/proposal/[id]] PDF generation failed", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "PDF_GENERATION_FAILED" },
      { status: 500 },
    );
  }
}
