import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getAllPosts, getPostBySlug, parseFrontmatter, slugify } from "../src/lib/blog.js";

describe("Lean markdown blog system", () => {
  it("BLOG-SEED: loads published starter post with frontmatter, tags, FAQ, and reading time", () => {
    const posts = getAllPosts(false);
    expect(posts.length).toBeGreaterThanOrEqual(1);
    const seed = getPostBySlug("pm-surya-ghar-subsidy-and-gst-guide");
    expect(seed).not.toBeNull();
    expect(seed?.frontmatter.status).toBe("published");
    expect(seed?.frontmatter.tags.length).toBeGreaterThan(0);
    expect(seed?.frontmatter.faq?.length).toBeGreaterThanOrEqual(1);
    expect(seed?.readingTime).toMatch(/\d+ min read/);
  });

  it("BLOG-DRAFT: hides draft posts unless allowDrafts=true and sorts newest first", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "solar-blog-"));
    try {
      fs.writeFileSync(path.join(tmp, "older.md"), `---\ntitle: "Older"\ndate: "2026-01-01"\nstatus: "published"\ntags: ["Solar"]\n---\nHello world`);
      fs.writeFileSync(path.join(tmp, "newer.md"), `---\ntitle: "Newer"\ndate: "2026-12-01"\nstatus: "published"\n---\nBody`);
      fs.writeFileSync(path.join(tmp, "secret.md"), `---\ntitle: "Draft"\ndate: "2026-12-30"\nstatus: "draft"\n---\nHidden`);
      const pub = getAllPosts(false, tmp);
      expect(pub.map((p) => p.slug)).toEqual(["newer", "older"]);
      expect(getPostBySlug("secret", false, tmp)).toBeNull();
      expect(getPostBySlug("secret", true, tmp)?.frontmatter.title).toBe("Draft");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("BLOG-FM: parses inline arrays, booleans, nested FAQ lists, and sanitizes slugs", () => {
    const parsed = parseFrontmatter(`---\ntitle: "Test"\ndraft: true\ntags: ["A", "B"]\nfaq:\n  - q: "Q1?"\n    a: "A1."\n---\n\nParagraph.`);
    expect(parsed.data.title).toBe("Test");
    expect(parsed.data.draft).toBe(true);
    expect(parsed.data.tags).toEqual(["A", "B"]);
    expect(parsed.data.faq).toEqual([{ q: "Q1?", a: "A1." }]);
    expect(parsed.content).toBe("Paragraph.");
    expect(slugify("Hello World! 2026")).toBe("hello-world-2026");
  });
});
