import fs from "node:fs";
import path from "node:path";

const BLOG_DIR = path.join(process.cwd(), "content", "blog");

export interface BlogFaqItem {
  q: string;
  a: string;
}

export interface BlogFrontmatter {
  title: string;
  slug: string;
  description: string;
  author: string;
  date: string;
  dateModified?: string;
  status: "published" | "draft";
  headerImage?: string;
  ogImage?: string;
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  tags: string[];
  faq?: BlogFaqItem[];
}

export interface BlogPost {
  slug: string;
  frontmatter: BlogFrontmatter;
  content: string;
  readingTime: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function unquote(val: string): string {
  const s = val.trim();
  if ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).replace(/\\"/g, "\"");
  }
  return s;
}

function parseInlineArray(raw: string): string[] {
  const inner = raw.trim().slice(1, -1).trim();
  if (!inner) return [];
  return inner.split(",").map((part) => unquote(part)).filter(Boolean);
}

/** Minimal zero-dependency YAML frontmatter parser for lean markdown blog posts. */
export function parseFrontmatter(raw: string): { data: Record<string, unknown>; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, content: raw };
  const [, yamlBlock, content] = match;
  const data: Record<string, unknown> = {};
  const lines = yamlBlock.split(/\r?\n/);
  let currentKey: string | null = null;
  let currentList: unknown[] | null = null;

  const flushList = () => {
    if (currentKey && currentList) {
      data[currentKey] = currentList;
    }
    currentKey = null;
    currentList = null;
  };

  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    // Nested object property inside a list item (e.g. "    a: ...")
    const nestedMatch = line.match(/^\s{4,}([A-Za-z0-9_]+):\s*(.*)$/);
    if (nestedMatch && currentList && currentList.length > 0) {
      const last = currentList[currentList.length - 1];
      if (last && typeof last === "object") {
        (last as Record<string, string>)[nestedMatch[1]] = unquote(nestedMatch[2]);
        continue;
      }
    }

    // List item ("  - value" or "  - q: ...")
    const listItemMatch = line.match(/^\s*-\s+(.*)$/);
    if (listItemMatch && currentKey) {
      currentList ??= [];
      const body = listItemMatch[1].trim();
      const objMatch = body.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (objMatch) {
        currentList.push({ [objMatch[1]]: unquote(objMatch[2]) });
      } else {
        currentList.push(unquote(body));
      }
      continue;
    }

    flushList();
    const kvMatch = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kvMatch) continue;
    const [, key, rawVal] = kvMatch;
    const val = rawVal.trim();
    if (val === "") {
      currentKey = key;
      currentList = [];
    } else if (val.startsWith("[") && val.endsWith("]")) {
      data[key] = parseInlineArray(val);
    } else if (val === "true" || val === "false") {
      data[key] = val === "true";
    } else {
      data[key] = unquote(val);
    }
  }
  flushList();
  return { data, content: content.trimStart() };
}

export function calculateReadingTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function normalizeTags(rawTags: unknown): string[] {
  if (Array.isArray(rawTags)) return rawTags.map((t) => String(t).trim()).filter(Boolean);
  if (typeof rawTags === "string") return rawTags.split(",").map((t) => t.trim()).filter(Boolean);
  return [];
}

function normalizeFaqs(rawFaq: unknown): BlogFaqItem[] | undefined {
  if (!Array.isArray(rawFaq)) return undefined;
  const items = rawFaq
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object"))
    .map((it) => ({ q: String(it.q ?? "").trim(), a: String(it.a ?? "").trim() }))
    .filter((it) => it.q && it.a);
  return items.length > 0 ? items : undefined;
}

export function getPostBySlug(slug: string, allowDrafts = false, blogDir = BLOG_DIR): BlogPost | null {
  const safeSlug = slugify(slug);
  if (!safeSlug) return null;
  const filePath = path.join(blogDir, `${safeSlug}.md`);
  if (!fs.existsSync(filePath)) return null;

  const { data, content } = parseFrontmatter(fs.readFileSync(filePath, "utf8"));
  const status: "published" | "draft" = data.status === "draft" || data.draft === true ? "draft" : "published";
  if (!allowDrafts && status === "draft") return null;

  const title = typeof data.title === "string" && data.title.trim() ? data.title.trim() : safeSlug;
  const description = typeof data.description === "string" ? data.description.trim() : "";
  const headerImage = typeof data.headerImage === "string" && data.headerImage.trim() ? data.headerImage.trim() : undefined;
  const ogImage = typeof data.ogImage === "string" && data.ogImage.trim() ? data.ogImage.trim() : headerImage;

  return {
    slug: safeSlug,
    frontmatter: {
      title,
      slug: typeof data.slug === "string" && data.slug.trim() ? slugify(data.slug) : safeSlug,
      description,
      author: typeof data.author === "string" && data.author.trim() ? data.author.trim() : "OpenRoof",
      date: typeof data.date === "string" && data.date.trim() ? data.date.trim() : "2026-12-31",
      dateModified: typeof data.dateModified === "string" ? data.dateModified.trim() : undefined,
      status,
      headerImage,
      ogImage,
      metaTitle: typeof data.metaTitle === "string" && data.metaTitle.trim() ? data.metaTitle.trim() : undefined,
      metaDescription: typeof data.metaDescription === "string" && data.metaDescription.trim() ? data.metaDescription.trim() : undefined,
      canonicalUrl: typeof data.canonicalUrl === "string" && data.canonicalUrl.trim() ? data.canonicalUrl.trim() : undefined,
      tags: normalizeTags(data.tags),
      faq: normalizeFaqs(data.faq),
    },
    content,
    readingTime: calculateReadingTime(content),
  };
}

export function getAllPosts(includeDrafts = false, blogDir = BLOG_DIR): BlogPost[] {
  if (!fs.existsSync(blogDir)) return [];
  const posts: BlogPost[] = [];
  for (const file of fs.readdirSync(blogDir)) {
    if (!file.endsWith(".md")) continue;
    const post = getPostBySlug(file.replace(/\.md$/, ""), includeDrafts, blogDir);
    if (post) posts.push(post);
  }
  return posts.sort((a, b) => {
    const da = Date.parse(a.frontmatter.date) || 0;
    const db = Date.parse(b.frontmatter.date) || 0;
    return db - da;
  });
}
