import Link from "next/link";
import React from "react";

export default function BlogPostNotFound() {
  return (
    <main className="container">
      <header className="page-header">
        <h1>Guide not found</h1>
        <p className="page-lead">This blog article does not exist or is still a draft.</p>
      </header>
      <div className="row-wrap">
        <Link href="/blog" className="btn btn-primary">← Back to Blog</Link>
        <Link href="/" className="btn">Open simulator</Link>
      </div>
    </main>
  );
}
