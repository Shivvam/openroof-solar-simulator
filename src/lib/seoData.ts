import { passesIndexQualityGate, type SeoEntity } from "@india-solar/seo-gates";

function normalizeSiteUrl(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return "https://indiasolarsim.in";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, "");
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export function buildAllSeoEntities(): SeoEntity[] {
  return [
    {
      path: "/epc-tools/battery-simulator",
      routeType: "epc_tool",
      title: "Free Solar + Battery (BESS) Simulator & Estimator India",
      h1: "Solar + BESS battery simulator",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 220,
    },
    {
      path: "/epc-tools/solar-calculator",
      routeType: "epc_tool",
      title: "100% Free Solar Estimator & Calculator India (With Proposal PDF)",
      h1: "Free solar estimator & calculator",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 220,
    },
    {
      path: "/epc-tools/size-calculator",
      routeType: "epc_tool",
      title: "Solar System Size Simulator & Calculator India",
      h1: "Solar + BESS size simulator",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 180,
    },
    {
      path: "/epc-tools/cost-calculator",
      routeType: "epc_tool",
      title: "Solar Cost, GST & EPC Margin Simulator India",
      h1: "EPC cost & margin simulator",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 180,
    },
    {
      path: "/epc-tools/proposal-builder",
      routeType: "epc_tool",
      title: "Free Custom Solar Proposal, BOM & SLD PDF Builder India",
      h1: "Proposal & BOM PDF builder",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 200,
    },
    // Fixture-backed regional routes stay noindex,follow until Tier-1 verification confirms tariffs & >=3 vendors
    {
      path: "/solar-subsidy/madhya-pradesh",
      routeType: "state",
      title: "Solar Subsidy in Madhya Pradesh (Fixture Preview)",
      h1: "Solar Subsidy in Madhya Pradesh",
      clickDepth: 1,
      verifiedTariff: false,
      localWords: 140,
      faqCount: 4,
    },
    {
      path: "/solar-panel/bhopal",
      routeType: "city",
      title: "Solar Panel in Bhopal (Fixture Preview)",
      h1: "Solar Panel in Bhopal",
      clickDepth: 2,
      verifiedTariff: false,
      localWords: 135,
      vendorCount: 0,
    },
    {
      path: "/solar-panel/bhopal/3kw-price",
      routeType: "city_size",
      title: "3 kW Solar Panel Price in Bhopal (Fixture Preview)",
      h1: "3 kW Solar Panel Price in Bhopal",
      clickDepth: 2,
      verifiedTariff: false,
      localWords: 130,
    },
    {
      path: "/battery-supplier/bhopal",
      routeType: "battery_city",
      title: "Battery Supplier in Bhopal (Fixture Preview)",
      h1: "Battery Supplier in Bhopal",
      clickDepth: 2,
      verifiedTariff: false,
      localWords: 130,
      vendorCount: 0,
    },
    {
      path: "/discom/MPMKVVCL/net-metering",
      routeType: "discom",
      title: "MPMKVVCL Net Metering Rules (Fixture Preview)",
      h1: "MPMKVVCL Net Metering Rules",
      clickDepth: 1,
      verifiedTariff: false,
      localWords: 140,
    },
  ];
}

export function getSitemapEntities(): SeoEntity[] {
  return buildAllSeoEntities().filter((e) => passesIndexQualityGate(e).includeInSitemap);
}

export function robotsFromGate(entity: SeoEntity) {
  const decision = passesIndexQualityGate(entity);
  return { index: decision.index, follow: decision.follow };
}
