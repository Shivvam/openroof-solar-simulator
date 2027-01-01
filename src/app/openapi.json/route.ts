import { buildOpenApiSpec } from "../../lib/agentDiscovery.js";
import { SITE_URL } from "../../lib/seoData.js";

export function GET() {
  return Response.json(buildOpenApiSpec(SITE_URL), {
    status: 200,
    headers: {
      "Content-Type": "application/openapi+json; charset=utf-8",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
