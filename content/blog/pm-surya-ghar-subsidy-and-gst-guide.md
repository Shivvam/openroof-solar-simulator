---
title: "PM Surya Ghar Subsidy, 70:30 GST & Battery Backup Explained (2026–27)"
slug: "pm-surya-ghar-subsidy-and-gst-guide"
description: "How central CFA, composite 70:30 solar GST, standalone 18% LFP battery GST (HSN 8507), and key portal deadlines affect your rooftop solar estimate in India."
author: "OpenRoof"
date: "2026-12-31"
status: "published"
tags: ["Subsidy", "GST", "BESS"]
faq:
  - q: "Does PM Surya Ghar subsidy cover battery storage?"
    a: "No. Central CFA applies only to eligible grid-connected DCR solar PV capacity, not to battery storage (HSN 8507, 18% GST)."
  - q: "What is the GST rate on rooftop solar plus battery?"
    a: "Under CBIC Notification 9/2025-IT(Rate), 70:30 composite solar supply has an effective 8.9% GST rate, while standalone LFP batteries are taxed at 18% under HSN 8507."
---

Estimating a rooftop solar or **Solar + BESS** system in India requires separating three policy layers that quotes often mix together: **central subsidy (CFA)**, **composite vs standalone GST**, and **state/DISCOM metering rules**.

This guide breaks down the exact rules built into the OpenRoof v2 engine.

---

## 1. Central PM Surya Ghar Subsidy (DC Basis)

- Up to **₹78,000** for general-category residential connections (up to 3 kW+ eligible DCR grid-connected solar PV).
- Up to **₹85,800** for special-category states (+10% tier).
- Batteries are **not** eligible for PM Surya Ghar CFA.
- Key scheme checkpoints (vintage `2026-12-30`):
  - Portal pause / reopen: `2026-12-18` → `2027-01-04`
  - Inverter details update deadline: `2027-01-15`
  - JanSamarth loan cutoff: `2027-02-28`
  - Scheme close: `2027-03-31` (no Phase 2.0 extension ordered yet)
  - DBT payout lag: **15 days statutory SLA** (MNRE Clause 6(t)), ~**45 days practical**

---

## 2. GST Split: Solar PV vs LFP Battery

Under **CBIC Notification 9/2025-IT(Rate)**, rooftop solar and batteries are modeled separately to avoid double-counting GST:

| Component | Basis | Effective GST |
|---|---|---|
| Grid-connected solar PV + inverter | 70:30 composite supply | **8.9%** |
| Standalone LFP battery pack | HSN 8507 | **18%** |

> Always confirm pre-GST vs GST-inclusive quotes with your installer before comparing prices per watt or per kWh.

---

## 3. Why Bill Payback Differs from Outage Resilience

A battery pack adds upfront cost (plus 18% GST) with zero PM Surya Ghar subsidy. That is why the simulator reports **two separate verdicts**:

1. **Bill verdict:** Whether the battery pays back from tariff savings alone (self-consumption or ToD arbitrage).
2. **Resilience verdict:** Whether the battery meaningfully covers your evening/outage backup hours.

Run your own numbers with zero sign-up on the [Solar + BESS simulator](/), check your utility under [DISCOM Net Metering](/discom), or compare cities on [City Prices](/solar-panel).
