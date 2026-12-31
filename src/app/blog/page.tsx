import type { Metadata } from "next";
import React from "react";
import { BlogList } from "../../components/BlogList.js";
import { JsonLd } from "../../components/JsonLd.js";
import { getAllPosts } from "../../lib/blog.js";
import { SITE_URL } from "../../lib/seoData.js";
import { SITE_NAME, buildPageJsonLd, buildPageMetadata } from "../../lib/seoMeta.js";

const PAGE_TITLE = "Solar & BESS Guides, Policy Notes & Blog";
const PAGE_DESC =
  "Lean markdown guides on India rooftop solar, LFP battery sizing, PM Surya Ghar subsidy, 70:30 GST, DISCOM net metering, and open-source simulation.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/blog",
});

export default function BlogIndexPage() {
  const posts = getAllPosts(false);
  const jsonLd = buildPageJsonLd({
    path: "/blog",
    name: PAGE_TITLE,
    description: PAGE_DESC,
    pageType: "CollectionPage",
    extra: [
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/blog#blog`,
        name: `${SITE_NAME} Blog`,
        description: PAGE_DESC,
        url: `${SITE_URL}/blog`,
        blogPost: posts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.frontmatter.title,
          description: post.frontmatter.description,
          datePublished: post.frontmatter.date,
          url: `${SITE_URL}/blog/${post.slug}`,
          author: { "@type": "Organization", name: post.frontmatter.author },
        })),
      },
    ],
  });

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Guides &amp; blog</h1>
          <span className="page-pill">Open Source · Privacy-First</span>
        </div>
        <p className="page-lead">{PAGE_DESC}</p>
      </header>
      <BlogList posts={posts} />
    </main>
  );
}
