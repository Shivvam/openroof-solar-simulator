import { CONSTANTS_V2 } from "../v2/contractsV2.js";

const WARNING_MESSAGES: Record<string, string> = {
  PMSG_PORTAL_PAUSED: `PM Surya Ghar portal applications are temporarily paused (from ${CONSTANTS_V2.scheme.pausedFrom}; scheduled reopening ${CONSTANTS_V2.scheme.reopensAt.slice(0, 10)}). Confirm live portal status before booking.`,
  PMSG_ENDED: `The PM Surya Ghar submission deadline (${CONSTANTS_V2.scheme.installSubmitBy}) has passed for the selected date, so central subsidy is set to ₹0 unless MNRE notifies an extension.`,
  PMSG_SLOT_NOT_GUARANTEED: `PM Surya Ghar central subsidy is subject to the national application cap (${(CONSTANTS_V2.scheme.applicationCap / 10000000).toFixed(0)} crore total), ${CONSTANTS_V2.scheme.janSamarthCutoffDate} JanSamarth loan cutoff, and ${CONSTANTS_V2.scheme.dbtStatutoryDays}-day statutory (~${CONSTANTS_V2.scheme.dbtPracticalDays}-day practical) DBT payout lag. A subsidy slot is not guaranteed until sanctioned on the portal.`,
  NON_DOMESTIC: "Commercial, industrial, and institutional connections do not qualify for residential PM Surya Ghar central subsidy.",
  OFF_GRID: "Off-grid systems are not connected to the utility grid and do not qualify for PM Surya Ghar central subsidy.",
  NON_DCR: "Non-DCR solar modules are selected. Domestic Content Requirement (DCR) modules are mandatory to claim PM Surya Ghar subsidy.",
  NON_ALMM: "Non-ALMM solar modules are selected. ALMM-listed modules are required to claim PM Surya Ghar subsidy.",
  TENANT_NO_NOC: "Tenants without a valid homeowner No-Objection Certificate (NOC) are not eligible for PM Surya Ghar central subsidy.",
  PRIOR_SUBSIDY: "This connection already received a rooftop solar subsidy earlier, so it is ineligible for a second PM Surya Ghar subsidy.",
  RWA_HAS_INDIVIDUAL: "Housing societies (RWA) cannot claim common-area PM Surya Ghar subsidy if individual households already hold subsidized solar plants.",
  STATE_TOPUP_CONSUMER_LIMIT_100K: "Tamil Nadu's additional state subsidy is capped at the first 1,00,000 eligible domestic consumers and depends on remaining state quota.",
  STATE_TOPUP_GJ_CLIFF_EXCEEDED: "Gujarat's Oct 2026 state subsidy framework (consumer share 10% general / 5% SC-ST) applies only up to 2.18 kWp; systems above 2.18 kWp receive central PM Surya Ghar subsidy only. Verify the primary GEDA government resolution before quoting.",
  STATE_TOPUP_GJ_PENDING_GR: "Gujarat's Oct 2026 state top-up (10% general / 5% SC-ST consumer share strictly up to 2.18 kWp) is not applied automatically until the primary GEDA government resolution is pinned. Confirm live eligibility on GEDA's portal.",
  STATE_TOPUP_BR_PENDING_GR: "Bihar's reported Aug 2026 state top-up (₹10,000/kW, capped at ₹20,000 for 2 kW; 5 lakh consumer limit) is not applied automatically until the primary Bihar Energy Dept GR is pinned (secondary trackers diverge on ₹10k vs ₹15k/kW).",
  STATE_TOPUP_MH_SMART_ELIGIBLE: "Your usage profile may qualify for Maharashtra's SMART targeted low-consumption subsidy (1 kW for households under 100 kWh/month, ₹10,000–₹17,500/kW). It is not applied automatically pending primary GR verification.",
  STATE_TOPUP_MH_SMART_ONLY: "Maharashtra's general domestic households receive central PM Surya Ghar subsidy only. The state SMART top-up is targeted exclusively to 1 kW systems for households using under 100 kWh/month.",
  STATE_TOPUP_LOW_CONFIDENCE: "State-level subsidy top-up rules for this state have limited/medium verification confidence and are not applied by default. Confirm eligibility with your state nodal agency before purchase.",
  STATE_TOPUP_UNAVAILABLE: "No verified state-level subsidy top-up is currently confirmed for this state. Only the central PM Surya Ghar subsidy (if eligible) is included in this estimate.",
  STATE_SUBSIDY_UNVERIFIED: "State-level subsidy rules for this state have not been verified in our database yet. Check your state renewable energy portal or enter a custom state subsidy override.",
  GIVE_IT_UP_SELECTED: "You chose to skip the central PM Surya Ghar subsidy (Give-It-Up option), allowing non-DCR modules without portal waiting timers.",
  OPEX_NO_CFA: "OPEX / PPA (zero-upfront lease) systems are not eligible for PM Surya Ghar central subsidy.",
  SANCTIONED_LOAD_ENHANCEMENT_REQUIRED: "The recommended solar capacity exceeds your utility's allowed ratio of sanctioned load. Apply for a sanctioned load enhancement before installation.",
  INVERTER_CONTINUOUS_OVERLOAD: "During simulated outages, critical backup demand briefly exceeded your hybrid inverter's continuous AC rating and was clipped.",
  INVERTER_SURGE_OVERLOAD: "Starting a fixed-speed AC on backup may exceed your hybrid inverter's surge rating. Consider an inverter-type AC or a larger hybrid inverter.",
  CEIG_REQUIRED: "Systems above your state's inspection threshold require Chief Electrical Inspector to Government (CEIG) safety approval before commissioning.",
  DT_CAPACITY_CHECK: "Connection approval is subject to available Distribution Transformer (DT) capacity at your local feeder.",
  DATA_STALE: "The tariff order referenced for this DISCOM has passed its stated validity period. Verify the latest approved electricity tariff with your utility.",
  // UI / API / Validation codes
  PINCODE_NOT_FOUND: "We do not have verified mapping for this pincode yet. Try switching to DISCOM selection to choose your electricity utility directly.",
  DISCOM_REQUIRED: "Please select your electricity utility (DISCOM) to run the simulation.",
  DISCOM_CHOICE_REQUIRED: "Multiple electricity utilities serve this pincode. Please choose your utility from the buttons above to continue.",
  DISCOM_TARIFF_UNAVAILABLE: "Complete domestic tariff slabs are not yet available for this utility. Switch to another DISCOM or check back once verified orders are added.",
  INVALID_PINCODE: "Please enter a valid 6-digit Indian pincode.",
  INVALID_INPUT: "Some simulation inputs look out of range. Please review your entries and try again.",
  UNKNOWN_LOCATION_OR_DISCOM: "We could not match that pincode or electricity utility. Please re-select your location.",
  RATE_LIMITED: "Too many PDF preview requests were made in a short period. Please wait a minute and click Refresh PDF.",
  NOT_FOUND: "We could not find a record for that pincode yet.",
  INVALID_JSON: "The request could not be processed. Please refresh the page and try again.",
  INVALID_OR_EXPIRED_SIGNATURE: "This proposal PDF link has expired. Please refresh the PDF preview to generate a new link.",
  SIMULATION_ERROR: "Unable to complete the simulation with the selected settings. Please check your inputs and try again.",
};

export function humanizeWarning(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) return "";
  if (WARNING_MESSAGES[trimmed]) return WARNING_MESSAGES[trimmed];
  // Gracefully humanize any unknown UPPER_SNAKE_CASE code instead of exposing implementation tokens
  if (/^[A-Z0-9_]+$/.test(trimmed)) {
    const words = trimmed.toLowerCase().replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1) + ".";
  }
  return trimmed;
}

export function humanizeWarnings(codes: string[]): string[] {
  return codes.map(humanizeWarning).filter(Boolean);
}

export function humanizeTopology(topology: string): string {
  switch (topology) {
    case "HYBRID":
      return "Hybrid (Solar + BESS)";
    case "OFF_GRID":
      return "Off-Grid (Solar + BESS)";
    case "ON_GRID":
      return "On-Grid (Solar Only)";
    default:
      return humanizeWarning(topology).replace(/\.$/, "");
  }
}
