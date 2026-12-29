import { buildRobotsRules } from "@india-solar/seo-gates";

export default function robots() {
  return { rules: buildRobotsRules(), sitemap: "https://indiasolarsim.in/sitemap.xml" };
}
