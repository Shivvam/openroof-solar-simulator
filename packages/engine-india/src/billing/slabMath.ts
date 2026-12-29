import type { DiscomPack } from "../contracts-extra.js";
import { assertCompleteTariff } from "../contracts-extra.js";

export function slabEnergyCharge(units: number, slabs: DiscomPack["slabs"]): number {
  const u = Math.max(0, units);
  let total = 0;
  for (const s of slabs) {
    if (s.rate === null) throw new Error(`TARIFF_INCOMPLETE: null rate at slab ${s.from}`);
    if (u <= s.from) break;
    const upper = s.to === null ? u : Math.min(u, s.to);
    total += Math.max(0, upper - s.from) * s.rate;
  }
  return total;
}

/**
 * Simple monthly import bill helper (used by load bill-inversion).
 * Full billing engine lives in billing/indiaBillingEngine.ts.
 */
export function basicMonthlyBillInr(units: number, pack: DiscomPack, phase: 1 | 3 = 1): number {
  assertCompleteTariff(pack);
  const fixed = phase === 3 ? pack.fixed.p3 : pack.fixed.p1;
  const energy = slabEnergyCharge(units, pack.slabs);
  const fppa = Math.max(0, units) * (pack.fppa ?? 0);
  const duty = (energy + fppa) * ((pack.dutyPct ?? 0) / 100);
  return fixed + energy + fppa + duty;
}

/** Invert a monthly INR bill to estimated monthly kWh using binary search. */
export function invertBillToKwh(billInr: number, pack: DiscomPack, phase: 1 | 3 = 1): number {
  assertCompleteTariff(pack);
  const fixed = phase === 3 ? pack.fixed.p3 : pack.fixed.p1;
  if (billInr <= fixed) return 0;
  let lo = 0;
  let hi = 20000;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) * 0.5;
    if (basicMonthlyBillInr(mid, pack, phase) < billInr) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}
