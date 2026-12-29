import { buildLlmsTxt } from "@india-solar/seo-gates";

export function GET() {
  return new Response(buildLlmsTxt(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
