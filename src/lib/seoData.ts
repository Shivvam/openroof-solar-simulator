import { passesIndexQualityGate, type SeoEntity } from "@india-solar/seo-gates";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://indiasolarsim.in";

export function buildAllSeoEntities(): SeoEntity[] {
  return [
    {
      path: "/epc-tools/size-calculator",
      routeType: "epc_tool",
      title: "Solar System Size Calculator India",
      h1: "Solar System Size Calculator India",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 160,
    },
    {
      path: "/epc-tools/cost-calculator",
      routeType: "epc_tool",
      title: "Solar EPC Cost & Margin Calculator India",
      h1: "Solar EPC Cost & Margin Calculator India",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 160,
    },
    {
      path: "/epc-tools/proposal-builder",
      routeType: "epc_tool",
      title: "Solar Proposal & BOM PDF Builder India",
      h1: "Solar Proposal & BOM PDF Builder India",
      clickDepth: 1,
      verifiedTariff: true,
      localWords: 160,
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
