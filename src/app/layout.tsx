import type { Metadata, Viewport } from "next";
import React from "react";
import { JsonLd } from "../components/JsonLd.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, OG_IMAGE_PATH, SITE_NAME, buildSiteJsonLd } from "../lib/seoMeta.js";
import { SITE_URL } from "../lib/seoData.js";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "free solar simulator India",
    "solar and battery simulator India",
    "BESS estimator India",
    "solar panel size calculator India",
    "rooftop solar cost estimator India",
    "free solar proposal PDF generator",
    "PM Surya Ghar subsidy simulator",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
    locale: "en_IN",
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: DEFAULT_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [OG_IMAGE_PATH],
  },
  robots: { index: true, follow: true },
  metadataBase: new URL(SITE_URL),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="alternate" type="text/plain" title="OpenRoof LLM Guide (llms.txt)" href={`${SITE_URL}/llms.txt`} />
        <link rel="alternate" type="text/plain" title="OpenRoof Full Reference (llms-full.txt)" href={`${SITE_URL}/llms-full.txt`} />
        <link rel="service-desc" type="application/openapi+json" title="OpenRoof OpenAPI 3.1 Spec" href={`${SITE_URL}/openapi.json`} />
      </head>
      <body>
        <JsonLd data={buildSiteJsonLd()} />
        <SiteHeader />

        {children}

        <SiteFooter />
      </body>
    </html>
  );
}
