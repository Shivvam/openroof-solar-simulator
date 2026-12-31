import { CONSTANTS_V2, type InputV2 } from "./contractsV2.js";

export interface SubsidyV2Result {
  cfa: number;
  topup: number;
  total: number;
  eligibleKw: number;
  ulaEligible: boolean;
  warnings: string[];
}

export function calcSubsidyV2(params: {
  input: InputV2;
  kwp: number;
  grossInr: number;
  monthlyGrossKwh?: number;
}): SubsidyV2Result {
  const { input, kwp } = params;
  const warnings: string[] = [];
  const c = CONSTANTS_V2.cfa;
  const sch = CONSTANTS_V2.scheme;
  const isSpecial = c.special.includes(input.location.state);

  if (input.finance.model === "OPEX") return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: ["OPEX_NO_CFA"] };
  if (input.solar.giveItUpSubsidy) return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: ["GIVE_IT_UP_SELECTED"] };
  if (!input.finance.central) return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings };

  if (input.asOf >= sch.pausedFrom && input.asOf <= "2027-01-04") warnings.push("PMSG_PORTAL_PAUSED");
  if (input.asOf > sch.installSubmitBy) {
    warnings.push("PMSG_ENDED");
    return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings };
  }
  warnings.push("PMSG_SLOT_NOT_GUARANTEED");

  const cat = input.connection.category;
  if (cat !== "DOMESTIC" && cat !== "RWA") return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: [...warnings, "NON_DOMESTIC"] };
  if (input.solar.topology === "OFF_GRID") return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: [...warnings, "OFF_GRID"] };
  if (!input.solar.dcr || !input.solar.almm) return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: [...warnings, !input.solar.dcr ? "NON_DCR" : "NON_ALMM"] };
  if (input.connection.ownership === "TENANT_NO_NOC") return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: [...warnings, "TENANT_NO_NOC"] };
  if (input.connection.priorSubsidy) return { cfa: 0, topup: 0, total: 0, eligibleKw: 0, ulaEligible: false, warnings: [...warnings, "PRIOR_SUBSIDY"] };

  let cfa = 0;
  let eligibleKw = kwp;
  if (cat === "RWA") {
    const ind = input.connection.rwaIndividualKw;
    eligibleKw = Math.min(kwp, Math.max(0, input.connection.households * c.rwaKwPerHome - ind), Math.max(0, c.rwaMaxKw - ind));
    cfa = eligibleKw * (isSpecial ? c.rwaSpecialPerKw : c.rwaPerKw);
  } else {
    const base = Math.min(c.cap, Math.min(kwp, 2) * c.first2PerKw + Math.min(Math.max(kwp - 2, 0), 1) * c.thirdPerKw);
    cfa = isSpecial ? Math.min(c.specialCap, base * c.specialMult) : base;
  }

  let topup = 0;
  let ulaEligible = false;
  if (input.finance.state) {
    if (input.finance.customStateSubsidyInr !== undefined) {
      topup = input.finance.customStateSubsidyInr;
    } else {
      const st = input.location.state;
      const top = (CONSTANTS_V2.topups as Record<string, { status: string; perKw?: number; maxKw?: number; cap?: number; rwaPerKw?: number; rwaMaxKw?: number; ulaMaxGrossKwh?: number; ulaMaxKw?: number; bands?: number[][]; flat?: number; minKw?: number; applyByDefault?: boolean }>)[st];
      if (!top || top.status === "UNVERIFIED_CHECK_PORTAL") {
        warnings.push("STATE_SUBSIDY_UNVERIFIED");
      } else if (top.status === "VERIFIED_NONE") {
        warnings.push("STATE_TOPUP_UNAVAILABLE");
      } else if (st === "DL") {
        if (cat === "RWA") topup = Math.min(eligibleKw, top.rwaMaxKw ?? 500) * (top.rwaPerKw ?? 11000);
        else {
          const raw = Math.min(top.cap ?? 78000, Math.min(kwp, top.maxKw ?? 3) * (top.perKw ?? 26000));
          topup = Math.min(raw, Math.max(0, params.grossInr - cfa));
          ulaEligible = (params.monthlyGrossKwh ?? 0) <= (top.ulaMaxGrossKwh ?? 400) && kwp <= (top.ulaMaxKw ?? 3);
        }
      } else if (st === "UP" && cat === "DOMESTIC") {
        topup = Math.min(top.cap ?? 30000, Math.min(kwp, top.maxKw ?? 2) * (top.perKw ?? 15000));
      } else if (st === "TN" && cat === "DOMESTIC" && top.bands) {
        const band = top.bands.find(([kw]) => kwp <= kw) ?? top.bands[top.bands.length - 1];
        topup = band ? band[1] : (top.cap ?? 22000);
        warnings.push("STATE_TOPUP_CONSUMER_LIMIT_100K");
      } else if (st === "GJ" && cat === "DOMESTIC") {
        warnings.push(kwp > 2.18 ? "STATE_TOPUP_GJ_CLIFF_EXCEEDED" : "STATE_TOPUP_GJ_PENDING_GR");
      } else if (st === "BR" && cat === "DOMESTIC") {
        warnings.push("STATE_TOPUP_BR_PENDING_GR");
      } else if (st === "MH" && cat === "DOMESTIC") {
        if ((params.monthlyGrossKwh ?? Infinity) <= 100 && kwp <= 1) warnings.push("STATE_TOPUP_MH_SMART_ELIGIBLE");
        else warnings.push("STATE_TOPUP_MH_SMART_ONLY");
      } else if (top.applyByDefault || input.finance.applyOptInTopup) {
        if (st === "RJ" && kwp >= (top.minKw ?? 1.1)) topup = top.flat ?? 17000;
        if (st === "WB") topup = Math.min(top.cap ?? 15000, kwp * (top.perKw ?? 5000));
      } else {
        warnings.push("STATE_TOPUP_LOW_CONFIDENCE");
      }
    }
  }
  return { cfa: Math.round(cfa), topup: Math.round(topup), total: Math.round(cfa + topup), eligibleKw, ulaEligible, warnings };
}

export function calcWdvTaxShieldSchedule(params: {
  openingBlock: number;
  years: number;
  taxRatePct: number;
  halfYearFirstYear: boolean;
  discountPct: number;
}): { annualShields: number[]; pvTotal: number } {
  const shields: number[] = [];
  let wdv = Math.max(0, params.openingBlock);
  let pvTotal = 0;
  const ad = CONSTANTS_V2.finance.ciAdPct / 100;
  const t = params.taxRatePct / 100;
  const d = params.discountPct / 100;
  for (let y = 1; y <= params.years; y++) {
    const rate = y === 1 && params.halfYearFirstYear ? ad / 2 : ad;
    const dep = wdv * rate;
    const shield = dep * t;
    shields.push(shield);
    pvTotal += shield / Math.pow(1 + d, y);
    wdv -= dep;
  }
  return { annualShields: shields, pvTotal };
}
