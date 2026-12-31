import { buildRobotsRules } from "@india-solar/seo-gates";
import { SITE_URL } from "../lib/seoData.js";

export default function robots() {
  return { rules: buildRobotsRules(), sitemap: `${SITE_URL}/sitemap.xml` };
}
