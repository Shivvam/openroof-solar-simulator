import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { findStateBySlug } from "../../../../lib/fixtures.js";

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  return {
    title: `पीएम सूर्य घर सब्सिडी — ${state}`,
    robots: { index: false, follow: true },
    alternates: { languages: { "en-IN": `/solar-subsidy/${state}`, "hi-IN": `/hi/solar-subsidy/${state}` } },
  };
}

export default async function HindiStateSubsidyPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const st = findStateBySlug(state);
  if (!st) notFound();
  return (
    <main className="container"><div className="card">
      <span className="badge badge-amber">फिक्स्चर पूर्वावलोकन — noindex</span>
      <h1>{st.name} में पीएम सूर्य घर सोलर सब्सिडी</h1>
      <p className="capsule">
        दिसंबर 2026 के संदर्भ नियमों के अनुसार, 3 किलोवाट ऑन-ग्रिड DCR रूफटॉप सोलर सिस्टम पर ₹78,000 तक केंद्रीय सब्सिडी (विशेष राज्यों में ₹85,800) उपलब्ध है।
      </p>
      <div className="row-wrap mt-2">
        <Link href="/" className="btn btn-primary">सिम्युलेटर खोलें</Link>
        <Link href={`/solar-subsidy/${state}`} className="btn">English View</Link>
      </div>
    </div></main>
  );
}
