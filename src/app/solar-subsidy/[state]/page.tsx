import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { CONSTANTS_V2, buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { JsonLd } from "../../../components/JsonLd.js";
import { SUBSIDY_V2_META, getStateTopupRows, isDiscomBlocked } from "../../../lib/dataSourcesV2.js";
import { findStateBySlug, hasCompleteDiscomTariff } from "../../../lib/fixtures.js";
import { SITE_URL, buildAllSeoEntities, robotsFromGate } from "../../../lib/seoData.js";
import { buildPageMetadata } from "../../../lib/seoMeta.js";
import { UNIVERSAL_DISCOM_PACKS } from "../../../lib/v2DiscomRegistry.js";

const STATE_LINKS = [
  { slug: "madhya-pradesh", label: "MP" },
  { slug: "delhi", label: "DL" },
  { slug: "maharashtra", label: "MH" },
  { slug: "telangana", label: "TG" },
  { slug: "karnataka", label: "KA" },
  { slug: "gujarat", label: "GJ" },
  { slug: "tamil-nadu", label: "TN" },
  { slug: "kerala", label: "KL" },
];

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const st = findStateBySlug(state);
  if (!st) return { robots: { index: false, follow: false } };
  const ent = buildAllSeoEntities().find((e) => e.path === `/solar-subsidy/${state.toLowerCase()}`) ?? {
    path: `/solar-subsidy/${state}`,
    routeType: "state" as const,
    title: `Solar Subsidy in ${st.name}`,
    h1: `Solar Subsidy in ${st.name}`,
    clickDepth: 2,
    verifiedTariff: false,
    localWords: 120,
    faqCount: 4,
  };
  return buildPageMetadata({
    title: ent.title,
    description: `PM Surya Ghar central CFA, state top-up status, DISCOM packs, and solar subsidy FAQs for ${st.name}.`,
    path: `/solar-subsidy/${state}`,
    robots: robotsFromGate(ent),
  });
}

export default async function StateSubsidyPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const st = findStateBySlug(state);
  if (!st) notFound();

  const pack = st.discoms.find((d) => hasCompleteDiscomTariff(d)) ?? st.discoms[0];
  const isSpecial = CONSTANTS_V2.cfa.special.includes(st.code);
  const sim3 = buildIndiaProposal({
    input: InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: st.capital.pincode, state: st.code, city: st.capital.city, discomId: pack.id },
      solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID", dcr: true },
    }),
    pack,
    pincode: st.capital,
  });
  const topupRow = getStateTopupRows().find((r) => r.code === st.code) ?? getStateTopupRows().find((r) => r.code === "MP")!;
  const tl = SUBSIDY_V2_META.v2Timeline;
  const faqs = [
    { q: `What is the PM Surya Ghar subsidy in ${st.name}?`, a: `Eligible domestic on-grid DCR rooftop systems up to 3 kW+ receive ₹${sim3.money.capex.cfa.toLocaleString("en-IN")} central CFA (${isSpecial ? "Special +10%" : "General"} tier, ${CONSTANTS_V2.cfa.cfaBasis}). State rule (${topupRow.status}): ${topupRow.detail}.` },
    { q: "Are batteries eligible for PM Surya Ghar Subsidy?", a: "No. PM Surya Ghar Subsidy applies only to grid-connected solar PV capacity, not battery storage (HSN 8507, 18% GST)." },
    { q: "What are the current v2 scheme deadlines and payout lag?", a: `Portal reopens ${CONSTANTS_V2.scheme.reopensAt.slice(0, 10)}, inverter update deadline ${tl.inverterDetailsUpdateBy}, JanSamarth loan cutoff ${tl.janSamarthCutoffDate}, and final submission ${CONSTANTS_V2.scheme.installSubmitBy}. Statutory DBT SLA is ${tl.dbtStatutoryDays} days (~${tl.dbtPracticalDays} days practical).` },
    { q: "Do tenants qualify for rooftop solar subsidy?", a: "Tenants with a valid owner NOC qualify; tenants without NOC do not receive CFA." },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: st.name, item: `${SITE_URL}/solar-subsidy/${state}` }] },
    ],
  };

  return (
    <main className="container">
      <JsonLd data={jsonLd} />
      <header className="page-header">
        <div className="page-title-row">
          <h1>Solar subsidy in {st.name}</h1>
          <span className="page-pill">{isSpecial ? "Special +10%" : "General tier"} · {topupRow.status}</span>
        </div>
        <p className="page-lead">
          Under PM Surya Ghar Muft Bijli Yojana (vintage {CONSTANTS_V2.vintage}), a 3 kW DCR on-grid system in {st.name} qualifies for
          ₹{sim3.money.capex.cfa.toLocaleString("en-IN")} central CFA. State rule: {topupRow.detail}.
        </p>
      </header>

      <div className="stack">
        <div className="row-wrap" style={{ gap: 6 }}>
          {STATE_LINKS.map((s) => (
            <Link key={s.slug} href={`/solar-subsidy/${s.slug}`} className={`btn btn-sm ${s.slug === state.toLowerCase() ? "btn-primary" : ""}`}>{s.label}</Link>
          ))}
        </div>

        <div className="grid-3">
          <div className="kpi"><div className="kpi-label">Central CFA (3 kW)</div><div className="kpi-value">₹{sim3.money.capex.cfa.toLocaleString("en-IN")}</div></div>
          <div className="kpi"><div className="kpi-label">State top-up (default)</div><div className="kpi-value">₹{sim3.money.capex.topup.toLocaleString("en-IN")}</div></div>
          <div className="kpi"><div className="kpi-label">JanSamarth cutoff</div><div className="kpi-value" style={{ fontSize: "1.2rem" }}>{tl.janSamarthCutoffDate}</div></div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>DISCOMs in {st.name} (v2 packs)</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>DISCOM</th><th>Regulator</th><th>Cycle</th><th>Confidence</th><th>Status</th></tr></thead>
              <tbody>
                {st.discoms.map((d) => {
                  const u = UNIVERSAL_DISCOM_PACKS[d.id];
                  const blocked = u ? isDiscomBlocked(u) : !hasCompleteDiscomTariff(d);
                  return (
                    <tr key={d.id}>
                      <td><Link href={`/discom/${d.id}/net-metering`}><strong>{d.id}</strong></Link></td>
                      <td>{d.regulator}</td>
                      <td>{d.cycle}</td>
                      <td><span className={`badge ${d.meta?.confidence === "HIGH" ? "badge-green" : "badge-amber"}`}>{d.meta?.confidence ?? "LOW"}</span></td>
                      <td><span className={`badge ${blocked ? "badge-red" : "badge-green"}`}>{blocked ? "Blocked (null PPAC)" : d.status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="assumptions-card">
          <h2 style={{ marginTop: 0 }}>PM Surya Ghar v2 timeline &amp; FAQ</h2>
          <p className="small muted">
            Applications (28 Dec 2026): <strong>{tl.appsAsOf20261228.toLocaleString("en-IN")}</strong> / {CONSTANTS_V2.scheme.applicationCap.toLocaleString("en-IN")} cap ·
            DBT lag: {tl.dbtStatutoryDays}d statutory / ~{tl.dbtPracticalDays}d practical ·
            Vendor reg. paused {tl.vendorRegistrationPausedFrom} ({tl.vendorActiveQueueCapPct}% active-queue cap).
          </p>
          {faqs.map((f) => (
            <div className="faq-item" key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>
          ))}
        </div>

        <div className="row-wrap">
          <Link href="/" className="btn btn-primary btn-arrow">Run custom simulator <span aria-hidden="true">→</span></Link>
          <Link href="/data-sources" className="btn">All data sources &amp; v2 audit →</Link>
        </div>
      </div>
    </main>
  );
}
