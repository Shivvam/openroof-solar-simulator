import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { JsonLd } from "../../../../components/JsonLd.js";
import { findCityBySlug } from "../../../../lib/fixtures.js";
import { buildPageJsonLd, buildPageMetadata } from "../../../../lib/seoMeta.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const pin = findCityBySlug(city);
  const label = pin?.city ?? city;
  return buildPageMetadata({
    title: `${label} में सोलर पैनल कीमत`,
    description: `${label} में रूफटॉप सोलर पैनल की कीमत, औसत धूप, GST और पीएम सूर्य घर सब्सिडी की जानकारी।`,
    path: `/hi/solar-panel/${city}`,
    locale: "hi_IN",
    robots: { index: false, follow: true },
    languages: { "en-IN": `/solar-panel/${city}`, "hi-IN": `/hi/solar-panel/${city}` },
  });
}

export default async function HindiCitySolarPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) notFound();
  return (
    <main className="container">
      <JsonLd data={buildPageJsonLd({
        path: `/hi/solar-panel/${city}`,
        name: `${pin.city} में सोलर पैनल और सब्सिडी`,
        description: `${pin.city} में औसत धूप ${pin.sunHours ?? "उपलब्ध"} घंटे/दिन और डीम्ड लिमिट ${pin.deemedKw} किलोवाट है।`,
        inLanguage: "hi-IN",
      })} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>{pin.city} में सोलर पैनल और सब्सिडी</h1>
          <span className="page-pill">फिक्स्चर पूर्वावलोकन</span>
        </div>
        <p className="page-lead">
          {pin.city} में औसत धूप {pin.sunHours} घंटे/दिन और डीम्ड लिमिट {pin.deemedKw} किलोवाट है। सटीक कीमत, GST और सब्सिडी के लिए कैलकुलेटर चलाएं।
        </p>
      </header>
      <div className="row-wrap">
        <Link href="/" className="btn btn-primary btn-arrow">कैलकुलेटर खोलें <span aria-hidden="true">→</span></Link>
        <Link href={`/solar-panel/${city}`} className="btn">English view</Link>
      </div>
    </main>
  );
}
