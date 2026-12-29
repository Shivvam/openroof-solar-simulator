import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { CONSTANTS, buildIndiaProposal, InputSchema } from "@india-solar/engine";
import { findStateBySlug } from "../../../lib/fixtures.js";
import { buildAllSeoEntities, robotsFromGate } from "../../../lib/seoData.js";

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
  return { title: ent.title, robots: robotsFromGate(ent) };
}

export default async function StateSubsidyPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const st = findStateBySlug(state);
  if (!st) notFound();

  const pack = st.discoms[0];
  const isSpecial = CONSTANTS.cfa.special.includes(st.code);
  const sim3 = buildIndiaProposal({
    input: InputSchema.parse({
      asOf: "2027-01-15",
      location: { pincode: st.capital.pincode, state: st.code, city: st.capital.city, discomId: pack.id },
      solar: { sizing: "KWP", kwp: 3, panelW: 550, topology: "ON_GRID", dcr: true },
    }),
    pack,
    pincode: st.capital,
  });
  const faqs = [
    { q: `What is the PM Surya Ghar subsidy in ${st.name}?`, a: `Eligible domestic on-grid DCR rooftop systems up to 3 kW+ receive ₹${sim3.money.capex.cfa.toLocaleString("en-IN")} central CFA (${isSpecial ? "Special +10%" : "General"} tier), plus any verified state top-up.` },
    { q: "Are batteries eligible for PM Surya Ghar CFA?", a: "No. Central CFA applies only to grid-connected solar PV capacity, not battery storage." },
    { q: "What is the current scheme submission deadline?", a: `Reference constants list ${CONSTANTS.scheme.installSubmitBy}. Confirm any live MNRE extension before quoting.` },
    { q: "Do tenants qualify for rooftop solar subsidy?", a: "Tenants with a valid owner NOC qualify; tenants without NOC do not receive CFA." },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "https://indiasolarsim.in/" }, { "@type": "ListItem", position: 2, name: st.name, item: `https://indiasolarsim.in/solar-subsidy/${state}` }] },
    ],
  };

  return (
    <main className="container stack">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="card">
        <span className="badge badge-amber">FIXTURE PREVIEW — noindex until Tier-1 verified</span>
        <h1>Solar Subsidy in {st.name}</h1>
        <p className="capsule">
          Under PM Surya Ghar Muft Bijli Yojana reference rules as of December 2026, a 3 kW DCR on-grid system in {st.name} qualifies for
          ₹{sim3.money.capex.cfa.toLocaleString("en-IN")} central CFA ({isSpecial ? "Special Category" : "General"} tier) and
          ₹{sim3.money.capex.topup.toLocaleString("en-IN")} state top-up, bringing indicative net cost to ₹{sim3.money.capex.net.toLocaleString("en-IN")}.
        </p>
        <h2>DISCOMs in {st.name} (Bundled Fixtures)</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>DISCOM</th><th>Regulator</th><th>Domestic Mode</th><th>Deemed kW</th><th>Status</th></tr></thead>
            <tbody>
              {st.discoms.map((d) => (
                <tr key={d.id}>
                  <td><Link href={`/discom/${d.id}/net-metering`}>{d.id}</Link></td>
                  <td>{d.regulator}</td>
                  <td>{d.metering.domestic}</td>
                  <td>{d.metering.deemedKw} kW</td>
                  <td><span className="badge badge-amber">{d.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Frequently Asked Questions</h2>
        {faqs.map((f) => (
          <div className="faq-item" key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>
        ))}
        <div className="row-wrap mt-2">
          <Link href="/" className="btn btn-primary">Run Custom Simulation</Link>
          <Link href={`/solar-panel/${st.capital.city.toLowerCase().replace(/\s+/g, "-")}`} className="btn">{st.capital.city} Prices</Link>
        </div>
      </div>
    </main>
  );
}
