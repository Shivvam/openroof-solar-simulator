import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { findCityBySlug } from "../../../../lib/fixtures.js";

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  return {
    title: `${city} में सोलर पैनल कीमत`,
    robots: { index: false, follow: true },
    alternates: { languages: { "en-IN": `/solar-panel/${city}`, "hi-IN": `/hi/solar-panel/${city}` } },
  };
}

export default async function HindiCitySolarPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const pin = findCityBySlug(city);
  if (!pin) notFound();
  return (
    <main className="container"><div className="card">
      <span className="badge badge-amber">फिक्स्चर पूर्वावलोकन — noindex</span>
      <h1>{pin.city} में सोलर पैनल और सब्सिडी</h1>
      <p className="capsule">
        {pin.city} में औसत धूप {pin.sunHours} घंटे/दिन और डीम्ड लिमिट {pin.deemedKw} किलोवाट है। सटीक कीमत, GST और सब्सिडी के लिए सिम्युलेटर चलाएं।
      </p>
      <div className="row-wrap mt-2">
        <Link href="/" className="btn btn-primary">सिम्युलेटर खोलें</Link>
        <Link href={`/solar-panel/${city}`} className="btn">English View</Link>
      </div>
    </div></main>
  );
}
