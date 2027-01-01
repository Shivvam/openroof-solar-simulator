import type { MetadataRoute } from "next";
import { CONSTANTS_V2 } from "@india-solar/engine";
import { getAllPosts } from "../lib/blog.js";
import { SITE_URL, getSitemapEntities } from "../lib/seoData.js";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date(`${CONSTANTS_V2.vintage}T00:00:00+05:30`);
  const blogPosts = getAllPosts(false).map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: new Date(p.frontmatter.dateModified ?? p.frontmatter.date),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...blogPosts,
    ...getSitemapEntities().map((e) => ({
      url: `${SITE_URL}${e.path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: e.routeType === "epc_tool" ? 0.9 : 0.8,
    })),
    { url: `${SITE_URL}/discom`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/solar-panel`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/data-sources`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/for-installers`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/for-installers/embed`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/for-battery-suppliers`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/llms.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/llms-full.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/openapi.json`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];
}
