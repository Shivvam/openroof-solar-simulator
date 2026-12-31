"use client";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import type { BlogPost } from "../lib/blog.js";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
}

export function BlogList({ posts }: { posts: BlogPost[] }) {
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("All");

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const p of posts) for (const t of p.frontmatter.tags) set.add(t);
    return ["All", ...Array.from(set)];
  }, [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      const matchesQ =
        !q ||
        p.frontmatter.title.toLowerCase().includes(q) ||
        p.frontmatter.description.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q);
      const matchesTag = selectedTag === "All" || p.frontmatter.tags.includes(selectedTag);
      return matchesQ && matchesTag;
    });
  }, [posts, query, selectedTag]);

  const isFiltering = query.trim() !== "" || selectedTag !== "All";
  const featured = !isFiltering && filtered.length > 0 ? filtered[0] : null;
  const rest = featured ? filtered.slice(1) : filtered;

  return (
    <div className="stack">
      <div className="card" style={{ padding: "14px 16px" }}>
        <div className="split-filter-bar" style={{ marginTop: 0 }}>
          <span className="input-box">
            <input
              type="text"
              aria-label="Search blog guides"
              placeholder="Search solar, BESS, subsidy, GST, DISCOM guides…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </span>
          <div className="row-wrap" style={{ gap: 6 }}>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`btn btn-sm ${selectedTag === tag ? "btn-primary" : ""}`}
                onClick={() => setSelectedTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {featured && (
        <article className="card blog-featured">
          <div className="row-wrap" style={{ gap: 6, marginBottom: 10 }}>
            <span className="badge badge-green">Featured guide</span>
            {featured.frontmatter.tags.map((t) => (
              <span key={t} className="badge">{t}</span>
            ))}
          </div>
          <h2 style={{ marginTop: 0 }}>
            <Link href={`/blog/${featured.slug}`}>{featured.frontmatter.title}</Link>
          </h2>
          {featured.frontmatter.description && (
            <p className="muted" style={{ margin: "6px 0 0", maxWidth: "70ch" }}>
              {featured.frontmatter.description}
            </p>
          )}
          <div className="row-between mt-2 small muted" style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
            <span>{formatDate(featured.frontmatter.date)} · {featured.readingTime}</span>
            <Link href={`/blog/${featured.slug}`} className="btn btn-sm btn-primary">Read article →</Link>
          </div>
        </article>
      )}

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "36px 20px" }}>
          <p className="muted" style={{ marginTop: 0 }}>No articles matched your filter.</p>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => { setQuery(""); setSelectedTag("All"); }}>
            Clear filters
          </button>
        </div>
      ) : rest.length > 0 ? (
        <div className="grid-2">
          {rest.map((post) => (
            <article key={post.slug} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div className="row-wrap" style={{ gap: 6, marginBottom: 10 }}>
                  {post.frontmatter.tags.map((t) => (
                    <span key={t} className="badge">{t}</span>
                  ))}
                </div>
                <h3 style={{ marginTop: 0 }}>
                  <Link href={`/blog/${post.slug}`}>{post.frontmatter.title}</Link>
                </h3>
                {post.frontmatter.description && (
                  <p className="small muted" style={{ margin: "6px 0 0" }}>{post.frontmatter.description}</p>
                )}
              </div>
              <div className="row-between mt-2 small muted" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <span>{formatDate(post.frontmatter.date)} · {post.readingTime}</span>
                <Link href={`/blog/${post.slug}`}><strong>Read →</strong></Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
