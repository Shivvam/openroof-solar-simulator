import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { JsonLd } from "../../../../components/JsonLd.js";
import { findStateBySlug } from "../../../../lib/fixtures.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const st = findStateBySlug(state);
  const label = st?.name ?? state;
  return buildPageMetadata({
    title: `पीएम सूर्य घर सब्सिडी — ${label}`,
    description: `${label} में पीएम सूर्य घर मुफ्त बिजली योजना के तहत केंद्रीय व राज्य सोलर सब्सिडी की जानकारी।`,
    path: `/hi/solar-subsidy/${state}`,
    locale: "hi_IN",
    robots: { index: false, follow: true },
    languages: { "en-IN": `/solar-subsidy/${state}`, "hi-IN": `/hi/solar-subsidy/${state}` },
  });
}

export default async function HindiStateSubsidyPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const st = findStateBySlug(state);
  if (!st) notFound();
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: `/hi/solar-subsidy/${state}`,
        name: `${st.name} में पीएम सूर्य घर सोलर सब्सिडी`,
        description: `${st.name} में 3 किलोवाट ऑन-ग्रिड DCR रूफटॉप सोलर सिस्टम पर ₹78,000 तक केंद्रीय सब्सिडी (विशेष राज्यों में ₹85,800)।`,
        inLanguage: "hi-IN",
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>{st.name} में पीएम सूर्य घर सोलर सब्सिडी</h1>
          <span className="page-pill">फिक्स्चर पूर्वावलोकन</span>
        </div>
        <p className="page-lead">
          संदर्भ नियमों के अनुसार, 3 किलोवाट ऑन-ग्रिड DCR रूफटॉप सोलर सिस्टम पर ₹78,000 तक केंद्रीय सब्सिडी (विशेष राज्यों में ₹85,800) उपलब्ध है।
        </p>
      </header>
      <div className="row-wrap">
        <Link href="/" className="btn btn-primary btn-arrow">कैलकुलेटर खोलें <span aria-hidden="true">→</span></Link>
        <Link href={`/solar-subsidy/${state}`} className="btn">English view</Link>
      </div>
    </main>
  );
}
