export interface MeterTelemetryPayload {
  optIn: boolean;
  intervals?: number[];
  dates?: string[];
  consumerNumber?: string;
}

export function prepareTelemetryRequest(payload: MeterTelemetryPayload): { send: boolean; body: { profile: number[] } | null } {
  if (!payload.optIn || !payload.intervals || payload.intervals.length === 0) {
    return { send: false, body: null };
  }
  // DPDP: strip dates, consumer numbers, and raw IDs; keep normalized shape only
  const max = Math.max(...payload.intervals, 1);
  const profile = payload.intervals.map((v) => Number((v / max).toFixed(4)));
  return { send: true, body: { profile } };
}

export interface PartnerLeadState {
  city: string;
  availablePartners: { id: string; name: string }[];
  selectedPartnerId: string | null;
  homeownerPii: { name: string; phone: string; email?: string };
}

export function getPartnerVisiblePayload(state: PartnerLeadState): { canMatch: boolean; releasePii: boolean; recipient: string | null; data: Record<string, string> | null } {
  const canMatch = state.availablePartners.length >= 3;
  if (!state.selectedPartnerId) {
    return { canMatch, releasePii: false, recipient: null, data: null };
  }
  return {
    canMatch,
    releasePii: true,
    recipient: state.selectedPartnerId,
    data: { name: state.homeownerPii.name, phone: state.homeownerPii.phone },
  };
}
