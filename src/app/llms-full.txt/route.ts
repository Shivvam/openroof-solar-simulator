import { buildLlmsFullTxt } from "@india-solar/seo-gates";
import { SITE_URL } from "../../lib/seoData.js";

export function GET() {
  return new Response(buildLlmsFullTxt(SITE_URL), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, s-maxage=86400" },
  });
}
