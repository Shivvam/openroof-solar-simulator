import type { Metadata } from "next";
import { SITE_URL } from "./seoData.js";

export const SITE_NAME = "OpenRoof";
export const DEFAULT_TITLE = "OpenRoof — Free Solar & BESS Proposal Maker for India";
export const DEFAULT_DESCRIPTION =
  "Free, no-signup, open-source (Apache-2.0) solar and battery (BESS) simulator for India. Size rooftop panels and LFP backup, check PM Surya Ghar subsidy and GST, and download Sales & Engineer PDF proposals.";
export const OG_IMAGE_PATH = "/opengraph-image";

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  locale?: "en_IN" | "hi_IN";
  type?: "website" | "article";
  robots?: Metadata["robots"];
  languages?: Record<string, string>;
}

export function buildPageMetadata(input: PageMetaInput): Metadata {
  const canonical = `${SITE_URL}${input.path === "/" ? "/" : input.path}`;
  const ogImage = { url: OG_IMAGE_PATH, width: 1200, height: 630, alt: `${input.title} — ${SITE_NAME}` };
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical,
      ...(input.languages ? { languages: input.languages } : {}),
    },
    openGraph: {
      type: input.type ?? "website",
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      url: canonical,
      locale: input.locale ?? "en_IN",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [OG_IMAGE_PATH],
    },
    ...(input.robots ? { robots: input.robots } : {}),
  };
}

export function buildSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        description: DEFAULT_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: ["en-IN", "hi-IN"],
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

export function buildPageJsonLd(opts: {
  path: string;
  name: string;
  description: string;
  pageType?: "WebPage" | "CollectionPage" | "TechArticle" | "AboutPage";
  inLanguage?: "en-IN" | "hi-IN";
  breadcrumbs?: BreadcrumbItem[];
  extra?: Array<Record<string, unknown>>;
}) {
  const url = `${SITE_URL}${opts.path === "/" ? "/" : opts.path}`;
  const crumbs: BreadcrumbItem[] = opts.breadcrumbs ?? (
    opts.path === "/"
      ? [{ name: SITE_NAME, path: "/" }]
      : [{ name: "Home", path: "/" }, { name: opts.name, path: opts.path }]
  );
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": opts.pageType ?? "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: opts.name,
        description: opts.description,
        inLanguage: opts.inLanguage ?? "en-IN",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        areaServed: { "@type": "Country", name: "India" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: c.name,
          item: `${SITE_URL}${c.path === "/" ? "/" : c.path}`,
        })),
      },
      ...(opts.extra ?? []),
    ],
  };
}
