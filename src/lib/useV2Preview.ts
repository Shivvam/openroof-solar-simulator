"use client";
import { useEffect, useState } from "react";
import {
  InputSchemaV2,
  V2_DISCOM_PACKS,
  runRichSimulationV2,
  type DiscomPack,
  type InputRaw,
  type Pincode,
  type RichSimulationV2Result,
  type TariffPackV2,
} from "@india-solar/engine";
import { UNIVERSAL_DISCOM_PACKS, universalToTariffPackV2 } from "./v2DiscomRegistry.js";

function toV2Pack(pack: DiscomPack): TariffPackV2 {
  const known = V2_DISCOM_PACKS[pack.id];
  if (known) return known;
  const univ = UNIVERSAL_DISCOM_PACKS[pack.id];
  if (univ) return universalToTariffPackV2(univ);
  return {
    discomId: pack.id,
    state: pack.state,
    orderRef: pack.tariffRef,
    effectiveFrom: pack.meta?.from ?? "2026-04-01",
    validUntil: pack.meta?.until,
    billingCycleMonths: pack.cycle === "BIMONTHLY" ? 2 : 1,
    fixedChargeModel: { type: "FLAT_PHASE", p1: pack.fixed.p1, p3: pack.fixed.p3 },
    slabStructure: {
      mode: "TELESCOPIC",
      slabs: pack.slabs.map((s) => ({ maxKwh: s.to, rate: s.rate ?? 0 })),
    },
    fppas: { mode: "INR_PER_KWH", value: pack.fppa ?? 0 },
    wheelingInrPerKwh: 0,
    electricityDuty: { mode: "FLAT_PCT", pct: pack.dutyPct ?? 0, base: "ENERGY_FPPA" },
    metering: {
      mode: pack.metering.domestic,
      settlement: pack.metering.settlement,
      exportRate: pack.metering.exportRate,
    },
    meterFees: {
      appFee: 0,
      labTestFee: pack.metering.meterFee.p1,
      p1Hardware: 0,
      p3Hardware: Math.max(0, pack.metering.meterFee.p3 - pack.metering.meterFee.p1),
      hardwareGstPct: 18,
    },
    maxSolarToSanctionedRatio: 1.0,
    ceigThresholdKw: 50,
    dtCapacityLimitPct: pack.metering.dtCapPct,
  };
}

export function useV2Preview(
  rawInput: InputRaw,
  pack: DiscomPack | null,
  pincode: Pincode | null,
  enabled = true,
): { v2: RichSimulationV2Result | null; v2Error: string | null } {
  const [v2, setV2] = useState<RichSimulationV2Result | null>(null);
  const [v2Error, setV2Error] = useState<string | null>(null);
  const key = JSON.stringify({ rawInput, packId: pack?.id, pin: pincode?.pincode, enabled });

  useEffect(() => {
    if (!enabled || !pack || !pincode) return;
    const timer = window.setTimeout(() => {
      try {
        const parsed = InputSchemaV2.parse({
          persona: rawInput.persona ?? "HOMEOWNER",
          asOf: rawInput.asOf,
          location: {
            pincode: pincode.pincode,
            state: pincode.state,
            city: pincode.city,
            discomId: pack.id,
            lat: pincode.lat,
            lon: pincode.lon,
            tier: pincode.tier,
          },
          connection: {
            category: rawInput.connection?.category ?? "DOMESTIC",
            phase: rawInput.connection?.phase ?? 1,
            sanctionedKw: rawInput.connection?.sanctionedKw ?? 3,
            ownership: rawInput.connection?.ownership ?? "OWNER",
          },
          consumption: {
            mode: rawInput.consumption?.mode ?? "MONTHLY_KWH",
            bracket: rawInput.consumption?.bracket ?? "2500_4000",
            monthlyKwh: rawInput.consumption?.monthlyKwh ?? 400,
            interval: rawInput.consumption?.interval,
            appliances: {
              ac15t: rawInput.consumption?.appliances?.ac15t ?? 1,
              ev4w: rawInput.consumption?.appliances?.ev4w ?? 0,
            },
            outage: { hoursPerDay: rawInput.consumption?.outage?.hoursPerDay ?? 2 },
          },
          solar: {
            sizing: rawInput.solar?.sizing ?? "FROM_BILL",
            offsetPct: rawInput.solar?.offsetPct ?? 100,
            kwp: rawInput.solar?.kwp ?? 3,
            panelW: rawInput.solar?.panelW ?? 550,
            topology: rawInput.solar?.topology ?? "HYBRID",
            dcr: rawInput.solar?.dcr ?? true,
            almm: rawInput.solar?.almm ?? true,
          },
          battery: {
            chemistry: rawInput.battery?.chemistry ?? "LFP",
            kwh: rawInput.solar?.topology === "ON_GRID" ? 0 : (rawInput.battery?.kwh ?? 5.12),
            invoiceMode: "SPLIT_INVOICE",
            coupling: "DC_HYBRID",
          },
          finance: {
            model: rawInput.finance?.model ?? "CAPEX",
            omMode: "AMC",
            includeReplacements: true,
          },
          epc: rawInput.epc ? { pricePerW: rawInput.epc.pricePerW } : undefined,
        });
        const res = runRichSimulationV2({ input: parsed, pack: toV2Pack(pack) });
        setV2(res);
        setV2Error(null);
      } catch (err) {
        setV2Error(err instanceof Error ? err.message : String(err));
      }
    }, 25);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { v2, v2Error };
}
