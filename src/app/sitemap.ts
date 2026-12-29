import type { MetadataRoute } from "next";
import { SITE_URL, getSitemapEntities } from "../lib/seoData.js";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-12-29T00:00:00+05:30");
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...getSitemapEntities().map((e) => ({
      url: `${SITE_URL}${e.path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
