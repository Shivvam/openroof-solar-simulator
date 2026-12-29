# Upstream Audit: `energysimulator-engine`

Commit: `3d75cba5755742862056611b4f449e618456cca4` (v0.10.0, Apache-2.0). Tests: 75/75 pass.

## Verified Core Mechanics (from `sim/engine.js`)
- **Step loop**: `STEPS_PER_DAY = 96`, `DAYS = 365`, `STEP_H = 0.25` (35,040 steps, non-leap year).
- **SoC band**: `BATTERY.minSocPct = 10` (floor 10%, ceiling 100%, usable 90%). Fixed — no DoD/reserve split or grid-outage mode.
- **C-rate**: `BATTERY.powerFactorC = 0.5` symmetric (`maxEnergyPerStep = cap * 0.5 * 0.25`). No separate charge/discharge C-rate.
- **RTE**: `BATTERY.roundTrip = 0.9` applied symmetrically via `eff = Math.sqrt(0.9)` on both charge and discharge. `V2H_ROUND_TRIP = 0.88`.
- **compareOptions**: Evaluates `solar`, `smart_ev`, `solar_boiler`, `smart_heat_pump`, `v2h`, `battery`, sorted ascending by `paybackYears` (null = Infinity). Uses fixed unit-scaled capex heuristic (`400 * unitScale`, `150 * unitScale`, `1500 * unitScale`) and flat tariff model without Indian slabs/subsidies.

## Export Disposition

| Export | Signature | Verdict | Reason |
|---|---|---|---|
| `STEPS_PER_DAY`, `DAYS` | constants `96`, `365` | KEEP | Matches 35,040 15-min non-leap steps |
| `PROFILES` | `{home, home_wfh, business}` | REPLACE | India residential/AC/pump/EV load shapes |
| `DEFAULTS` | config object | REPLACE | EU-centric flat defaults; replaced by Zod `Input` |
| `CURRENCIES` | array of 26 currencies | DROP | India-only (INR) |
| `APPLIANCE_PRESETS` | EU kWh presets | REPLACE | India AC/geyser/pump/EV specs |
| `BATTERY` | `{minSocPct, powerFactorC, roundTrip}` | REPLACE | LFP/LEAD asymmetric C-rate, DoD, reserve, fade |
| `V2H_ROUND_TRIP` | `0.88` | KEEP | Referenced conceptually if V2H modeled |
| `GRID_CHARGE_MARGIN` | `0.03` | REPLACE | Currency-specific; derive from Indian ToD spreads |
| `VERDICT` | `{years:15, cautiousYears:12, fade:0.02, discount:0.02, swing:0.25}` | REPLACE | India 25-yr horizon, `ref/constants.json` discount, VoLL split |
| `isV2hPluggedIn` | `(day, hour, schedule)` | KEEP | Reusable helper pattern |
| `monthlyPeaks` | `(importSeries, minKw)` | KEEP | Useful for C&I demand charge check |
| `stepPrices` | `(input)` | REPLACE | India ToD blocks & DISCOM slabs |
| `dailyOutdoorTemp` | `(day, hemisphere)` | REPLACE | Mid-latitude EU curve (-4..25°C); India needs 48°C+ & monsoon |
| `heatPumpCop` | `(tempC)` | DROP | Space heating HP rare in India residential |
| `resolveLocalTemp` | `(localTemp)` | KEEP | Clean 365/8760 aggregator |
| `dailySolarCloud` | `(day, hemisphere)` | REPLACE | Needs India monsoon dip |
| `isDstDay` | `(day, hemisphere)` | DROP | India has no DST (fixed IST UTC+05:30) |
| `solarShape` | `(day, hour, hemi, ori, dst)` | REPLACE | Needs tropical latitude, monsoon, no DST |
| `tiltSeasonFactor` | `(day, tiltDeg, ori, hemi)` | REPLACE | Hardcodes `phi = 48°` (EU) |
| `buildYear` | `(input, prices)` | REPLACE | India PV + load + outage mask |
| `dispatch` | `(load, sun, batteryKwh, prices, opts)` | REPLACE | Needs islanding, curtailment, reserve vs outage DoD, strategies |
| `simulate` | `(raw)` | REPLACE | Orchestrated via `engine-india` |
| `dayView` | `(result, day)` | KEEP | Clean 96-step slice for charting |
| `sweepBattery` | `(raw, sizes)` | REPLACE | Catalog packs + India tariff billing |
| `lifetimeValue` | `(saving, capex, years)` | REPLACE | Replaced by `indiaCashflowEngine` (esc, deg, GST, DBT, loan) |
| `batteryVerdict` | `(raw, rows)` | REPLACE | Needs YES/MAYBE/NO across 3 cases + VoLL |
| `monthly` | `(result)` | KEEP | 12-month aggregation pattern |
| `compareOptions` | `(raw, {result, verdict})` | REPLACE | Compare ON_GRID DCR/non-DCR, HYBRID LFP/LEAD, load shifting |
| `projectLifetime` | `(raw, result)` | REPLACE | 25-yr CAPEX/OPEX/AD/ITC/DBT cashflow |

Upstream `sim/meter.js` parser patterns are kept as reference for browser-only `METER_FILE` CSV/Green Button XML import.
