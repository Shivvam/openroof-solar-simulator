import { handleGetPincode } from "../../../../../lib/handlers.js";

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  return handleGetPincode(code);
}
