import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildPageJsonLd, buildPageMetadata, buildSiteJsonLd, OG_IMAGE_PATH } from "../src/lib/seoMeta.js";

const APP_DIR = path.resolve(__dirname, "../src/app");

function findPages(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findPages(full));
    else if (entry.name === "page.tsx") out.push(full);
  }
  return out.sort();
}

describe("Automatic SEO: JSON-LD, OpenGraph & Twitter Cards", () => {
  it("SEO-ROOT: layout.tsx provides global OG, Twitter, baseline JSON-LD, and OG/Twitter images exist", () => {
    const layout = fs.readFileSync(path.join(APP_DIR, "layout.tsx"), "utf8");
    expect(layout).toContain("openGraph:");
    expect(layout).toContain("twitter:");
    expect(layout).toContain("buildSiteJsonLd()");
    expect(layout).toContain("<JsonLd");
    expect(fs.existsSync(path.join(APP_DIR, "opengraph-image.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(APP_DIR, "twitter-image.tsx"))).toBe(true);
  });

  it("SEO-ALL-PAGES: every page.tsx uses buildPageMetadata and (except /embed) renders page-level JsonLd", () => {
    const pages = findPages(APP_DIR);
    expect(pages.length).toBeGreaterThanOrEqual(19);
    for (const file of pages) {
      const rel = path.relative(APP_DIR, file);
      const src = fs.readFileSync(file, "utf8");
      expect(src, `${rel} missing buildPageMetadata`).toContain("buildPageMetadata(");
      if (rel !== path.join("embed", "page.tsx")) {
        expect(src, `${rel} missing <JsonLd`).toContain("<JsonLd");
      }
    }
  });

  it("SEO-BUILDERS: buildPageMetadata, buildSiteJsonLd, and buildPageJsonLd emit valid structured data", () => {
    const meta = buildPageMetadata({ title: "Test", description: "Desc", path: "/solar-panel" });
    expect(meta.openGraph?.title).toBe("Test");
    expect(meta.openGraph?.url).toContain("/solar-panel");
    expect(meta.twitter?.title).toBe("Test");
    expect(meta.alternates?.canonical).toContain("/solar-panel");
    expect(JSON.stringify(meta.openGraph?.images)).toContain(OG_IMAGE_PATH);

    const site = buildSiteJsonLd();
    expect(site["@context"]).toBe("https://schema.org");
    expect(site["@graph"].map((n) => n["@type"])).toEqual(["Organization", "WebSite"]);

    const page = buildPageJsonLd({ path: "/discom", name: "DISCOMs", description: "Lookup", pageType: "CollectionPage" });
    expect(page["@context"]).toBe("https://schema.org");
    expect(page["@graph"].map((n) => n["@type"])).toEqual(["CollectionPage", "BreadcrumbList"]);
  });
});
