import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { JsonLd } from "../../../components/JsonLd.js";
import { MarkdownRenderer } from "../../../components/MarkdownRenderer.js";
import { getAllPosts, getPostBySlug } from "../../../lib/blog.js";
import { SITE_URL } from "../../../lib/seoData.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../lib/seoMeta.js";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllPosts(false).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug, false);
  if (!post) return { robots: { index: false, follow: false } };
  const fm = post.frontmatter;
  const title = fm.metaTitle ?? fm.title;
  const description = fm.metaDescription ?? fm.description;
  const base = buildPageMetadata({
    title,
    description,
    path: `/blog/${post.slug}`,
    type: "article",
  });
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: fm.date,
      modifiedTime: fm.dateModified ?? fm.date,
      authors: [fm.author],
      ...(fm.ogImage ? { images: [{ url: fm.ogImage, width: 1200, height: 630, alt: title }] } : {}),
    },
  };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug, false);
  if (!post) notFound();

  const { frontmatter: fm, content, readingTime } = post;
  const url = `${SITE_URL}/blog/${post.slug}`;
  const faqs = fm.faq ?? [];
  const jsonLd = buildPageJsonLd({
    path: `/blog/${post.slug}`,
    name: fm.title,
    description: fm.description,
    pageType: "TechArticle",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: fm.title, path: `/blog/${post.slug}` },
    ],
    extra: [
      {
        "@type": "BlogPosting",
        headline: fm.title,
        description: fm.description,
        url,
        datePublished: fm.date,
        dateModified: fm.dateModified ?? fm.date,
        author: { "@type": "Organization", name: fm.author },
        keywords: fm.tags.join(", "),
      },
      ...(faqs.length > 0
        ? [{
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }]
        : []),
    ],
  });

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <article className="blog-article">
        <header className="page-header">
          <div className="small muted row-wrap" style={{ gap: 6, marginBottom: 14 }}>
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/blog">Blog</Link>
            <span>/</span>
            <span>{fm.title}</span>
          </div>
          {fm.tags.length > 0 && (
            <div className="row-wrap" style={{ gap: 6, marginBottom: 12 }}>
              {fm.tags.map((t) => <span key={t} className="badge">{t}</span>)}
            </div>
          )}
          <h1>{fm.title}</h1>
          {fm.description && <p className="page-lead">{fm.description}</p>}
          <div className="small muted row-wrap mt-2" style={{ gap: 14 }}>
            <span>By <strong>{fm.author}</strong></span>
            <span>{formatDate(fm.date)}</span>
            {fm.dateModified && <span>Updated {formatDate(fm.dateModified)}</span>}
            <span>{readingTime}</span>
          </div>
        </header>

        {fm.headerImage && (
          <div className="blog-cover mb-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fm.headerImage} alt={fm.title} />
          </div>
        )}

        <div className="card">
          <MarkdownRenderer content={content} />
        </div>

        {faqs.length > 0 && (
          <section className="card mt-2">
            <h2 style={{ marginTop: 0 }}>Frequently asked questions</h2>
            {faqs.map((f) => (
              <div className="faq-item" key={f.q}>
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </section>
        )}

        <div className="row-wrap mt-3">
          <Link href="/blog" className="btn">← All guides</Link>
          <Link href="/" className="btn btn-primary btn-arrow">Run Solar + BESS simulator <span aria-hidden="true">→</span></Link>
        </div>
      </article>
    </main>
  );
}
