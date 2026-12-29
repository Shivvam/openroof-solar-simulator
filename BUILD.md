# BUILD: India Solar Sim
Agent: follow these steps. Read only down to the payload marker (first ~25 lines); step 1 writes the rest to disk.

1. In the fork's root (empty dir is fine; P0 brings in upstream), create the sub-files. Do not retype them:
```sh
awk '/^<!-- file: /{f=$3;d=f;if(sub(/\/[^\/]*$/,"",d))system("mkdir -p \""d"\"");next} /^<!-- end -->/{f="";next} f{print>f}' BUILD.md
```
2. Read `AGENTS.md`. Implement P0 to P7 in order, without pausing between phases. Use a fresh subagent per phase if available.
3. After each phase: `pnpm gate P<n>` exits 0 → update `STATUS.md`, commit, continue.
4. Stop early only if: a gate still fails after 3 distinct fixes, a golden value looks wrong, or a required tool or network is missing. Missing real-world data is not a stop: mark `BLOCKED`, use fixtures, continue.
5. Always finish (also after an early stop) by writing `IMPLEMENTATION_SUMMARY.md` (≤80 lines) and replying with its path plus 5 lines:
   - table: phase | PASS/FAIL/NOT RUN | tests passed/total | commit
   - what was built; how to run it
   - deviations from spec, with reason
   - `BLOCKED` data items and unverified constants
   - not done, including `pnpm verify:deploy` if nothing is deployed
   - next actions for the human

Report only results from commands you ran. Never skip, weaken or delete a test to pass a gate.

<!-- payload -->
<!-- file: AGENTS.md -->
# India Solar Sim v5: agent rules
Fork `michaelversluis/energysimulator-engine` (Apache-2.0) into an India-only solar, battery and EPC-proposal platform.

## Load only
This file + `phases/P<n>.md` for the current phase + the keys you need from `ref/constants.json`. Never load other phases.

## Phases (strict order)
P0 fork+harness · P1 contracts · P2 physics · P3 money · P4 proposal · P5 data · P6 web · P7 SEO/GEO/launch

## Loop
1. Read `STATUS.md`, then the phase file.
2. Write the listed tests first; test name starts with its ID.
3. Implement until `pnpm gate P<n>` exits 0.
4. Append to `STATUS.md`: phase, commit, gate result, open `BLOCKED` items (max 5 lines). Commit. Continue to the next phase.

## Hard rules
- TypeScript strict ESM, pnpm workspaces, Vitest, Zod, Next.js App Router.
- `packages/engine-india`: pure; no DOM, fs, network, clock or randomness. Dates arrive as `asOf`; random draws use a seed.
- Constants come from `ref/constants.json` or `data/`; never inline.
- Never invent a tariff, subsidy, price or vendor. Missing = `null` + `BLOCKED` note. Tests use `fixtures/` (synthetic or frozen).
- No live network in gates. Live checks go in `pnpm verify:deploy`.
- Never edit a golden expected value to pass. If it looks wrong, record `BLOCKED` and stop.
- Money: INR; round only at invoice/bill lines. Time: IST; 35,040 steps of 15 min (non-leap year).
- Keep `LICENSE`, `NOTICE`; log changes in `ATTRIBUTIONS_AND_CHANGES.md`. Do not claim to be Energy Simulator.
- Output: diffs only, no file echoes, no narration. Files under 300 lines.

## Layout
`packages/{engine-india,proposal-pdf,seo-gates,data-pipeline}` · `apps/web-nextjs` · `fixtures/` · `data/` · `ref/`
<!-- end -->
<!-- file: ref/constants.json -->
{
"vintage":"2026-12-29",
"confirm":"Inherited from spec v4 or secondary sources. P5 must confirm each against Tier-1 before production.",
"cfa":{"first2PerKw":30000,"thirdPerKw":18000,"cap":78000,"specialMult":1.1,"specialCap":85800,"rwaPerKw":18000,"rwaSpecialPerKw":19800,"rwaMaxKw":500,"rwaKwPerHome":3,
 "special":["UK","HP","JK","LA","SK","AR","AS","MN","ML","MZ","NL","TR","AN","LD"]},
"scheme":{"installSubmitBy":"2027-03-31","applicationCap":10000000,"pausedFrom":"2026-12-18","reopensAt":"2027-01-04T16:00:00+05:30","vendorSelectDays":7,"installDays":30,"rwaExemptFromDayLimits":true,"dbtLagDays":45},
"topups":{"DL":{"perKw":26000,"maxKw":3,"cap":78000,"limitToCostMinusCfa":true,"rwaPerKw":11000,"residentialGbi":0},"UP":{"perKw":15000,"maxKw":2,"cap":30000},"TN":{"flat":20000,"confidence":"MEDIUM"},"RJ":{"confidence":"LOW","applyByDefault":false},"MP":null},
"delhiBill":{"basis":"GROSS_INCL_SOLAR","fullMaxKwh":200,"partialMaxKwh":400,"partialCapInr":800},
"gst":{"equipShare":0.7,"equipRate":0.05,"serviceShare":0.3,"serviceRate":0.18},
"loans":{"jansamarth":{"max":200000,"maxKw":3,"ratePct":7},"sbi":{"max":600000,"maxMonths":120}},
"sizing":{"retention":0.86,"roofMult":1.35,"modulesW":[400,540,550,600,610],"glassSqm":{"400":null,"540":2.58,"550":2.58,"600":2.7,"610":2.7}},
"battery":{"LFP":{"rtePct":90,"dodPct":85,"chargeC":0.5,"dischargeC":0.8,"cycles":5000,"years":12,"fadePctYr":1.8,"maintInrYr":0,"packsKwh":[2.56,5.12,10.24,15.36],"packInrMid":{"5.12":95000,"10.24":175000}},
 "LEAD":{"rtePct":78,"dodPct":50,"chargeC":0.15,"dischargeC":0.25,"cycles":450,"years":4,"fadePctYr":5,"maintInrYr":1200,"packsKwh":[5.0],"packInrMid":{"5.0":50000}}},
"onGridMidInr":{"1":70000,"2":135000,"3":180000,"4":265000,"5":323000,"10":580000},
"capexTierMult":{"TIER_1":1.03,"TIER_2":1,"TIER_3_RURAL":1.08,"HILL_ISLAND_SPECIAL":1.15},
"epcSplitPct":{"modules":50,"inverters":12,"structureCablingCivil":25,"epcMargin":13},
"contingencyPct":7.5,
"tod":{"solarMaxMult":0.8,"peakMinMultRes":1.1,"peakMinMultCI":1.2},
"finance":{"degradationPct":0.6,"tariffEscPct":4,"discountPct":7.5,"years":25,"ppaInrPerKwh":4.5,"ppaEscPct":2,"ppaYears":15,"ciAdPct":40},
"bots":{"allow":["OAI-SearchBot","ChatGPT-User","Claude-SearchBot","Claude-User","PerplexityBot","Perplexity-User","Googlebot","Bingbot","Applebot","DuckAssistBot","Google-Extended"],
 "training":{"GPTBot":"allow","ClaudeBot":"allow","Applebot-Extended":"allow","CCBot":"disallow"},"banned":["anthropic-ai","Claude-Web"],"privatePaths":["/api/","/admin/","/internal/","/embed?preview="]}
}
<!-- end -->
<!-- file: phases/P0.md -->
# P0 Fork and harness
Needs: none.
## Build
- Clone upstream, run its tests, record commit SHA and results.
- `docs/audit.md` (≤80 lines): each export of `sim/engine.js` and `VERDICT`: signature, keep/replace/drop. Verify from source: step loop, SoC band, C-rate, RTE, `compareOptions` (spec authors never read the source).
- Monorepo per layout; copy `ref/`; create `STATUS.md`.
- `scripts/gate.ts`: `pnpm gate Pn` = typecheck + lint + tests for P0..Pn; fails if any ID under `## Tests` in `phases/P0..Pn.md` lacks a passing test.
- CI runs the gate for the latest phase.
## Tests
- P0-UP: vendored copy reproduces upstream output for one fixed input.
- P0-LIC: LICENSE, NOTICE byte-identical to upstream (or absence recorded).
- P0-GATE: gate fails on a deliberately unimplemented ID.
## Done
`pnpm gate P0`
<!-- end -->
<!-- file: phases/P1.md -->
# P1 Contracts and fixtures
Needs: P0.
## Build
`engine-india/src/contracts.ts`: Zod schemas, inferred types, JSON Schema export, URL codec. `?` optional, `=` default.

```ts
Input {
 persona: HOMEOWNER|EPC_PRO = HOMEOWNER
 asOf: date; applicationDate?: date; installSubmitDate?: date   // = asOf
 location: {pincode /^[1-9]\d{5}$/, state /^[A-Z]{2}$/, city, district?, discomId, lat? 6..38, lon? 68..98, climate?: HOT_DRY|WARM_HUMID|COMPOSITE|TEMPERATE|COLD_HILL}
 connection: {category: DOMESTIC|RWA|COMMERCIAL_LT|INDUSTRIAL_HT, phase: 1|3, sanctionedKw 0.5..500, ownership: OWNER|CO_OWNER|TENANT_NOC|TENANT_NO_NOC, smartMeter: bool, households?, rwaIndividualKw=0, metering: AUTO|NET|NET_BILLING|GROSS|VIRTUAL = AUTO, priorSubsidy=false, includeMeterFee=true, exportFeePerKwh=0, demandPerKwMonth=0}
 consumption: {mode: BILL_BRACKET|PRESET|MONTHLY_KWH|MONTHLY_INR|KWH_12|METER_FILE,
   bracket?: LT1500|1500_2500|2500_4000|4000_8000|GT8000, preset?: LOW_150|AVG_300|AC_600|VILLA_1000|SME_1500,
   monthlyKwh?, monthlyInr?, kwh12?: number[12], interval?: number[35040],
   appliances?: {ac15t 0..15=1, acUse: NIGHT|AFTERNOON_NIGHT|DAY|PRECOOL|MINIMAL = NIGHT, ev2w=0, ev4w=0, evKwhYr=0, evKw: 3.3|7.4|11 = 7.4, evWindow: EVENING|NIGHT|SOLAR|TOD = NIGHT, v2hKwh=0, geysers=1, geyserDiverter=false, pumpHp=0.5, pumpSolar=false},
   outage?: {hoursPerDay 0..16=1, bias: EVENING|DAY|UNIFORM = EVENING, criticalPct 10..100=45, criticalAc=false, vollPerKwh=0, seed=1}}
 solar: {sizing: FROM_BILL|KWP|PANELS = FROM_BILL, offsetPct 20..120=100, kwp? 0..500, panelW: 400|540|550|600|610 = 550, panels?, tech: PERC|TOPCON|NTYPE = TOPCON, roundPanels=true, roof: RCC|SHED|PERGOLA|GROUND = RCC, roofSqm?, roofMult 1.15..1.6=1.35, topology: ON_GRID|HYBRID|OFF_GRID, dcr: bool, almm=true, facing: S|SE|SW|EW|FLAT = S, tilt? 0..45, shadePct 0..50=5, wiringPct 1..10=3, cleaning: WEEKLY|BIWEEKLY|MONTHLY|SEASONAL = BIWEEKLY, quotePreGst?, quoteGross?}
 battery: {sweep=true, kwh? 0..100, chemistry: LFP|LEAD = LFP, strategy: SELF|TOD|BACKUP|PEAK = SELF, reservePct 10..80=20, replacesUps=true}
 setupB?: {kwp=5, kwh=5.12, topology=HYBRID}
 finance: {model: CAPEX|OPEX|BOTH = CAPEX, funding: CASH|JANSAMARTH|SBI|DELHI_ULA, central: bool, state: bool, gstComposite=true, ciTaxBenefit=false, loanPct=7, loanMonths 12..120=60, degradationPct=0.6, tariffEscPct=4, discountPct=7.5, years 10..25=25, ppaRate=4.5, ppaEscPct=2, ppaYears 5..25=15}
 epc?: {company, logoUrl, accent, rep, whatsapp, customer, pricePerW 25..120, marginPct 5..35=13, contingencyPct 0..15=7.5, engineerPack=true}
 telemetry?: {settings=false, profile=false}
}
Output {
 meta: {id, generatedAt, vintage, tariffRef, confidence: HIGH|MEDIUM|LOW, warnings: string[]}
 layout: {panels, panelW, kwp, inverterKva, glassSqm, roofSqm, roofSqft, strings, perString, stringVoc, rows, cols}
 generation: {yearKwh, yieldPerKwp, pr, monthKwh[12], lossPct: {temperature, soiling, shading, wiring, inverter, outage}, trees, co2t25}
 money: {invoice: {preGst, equipBase, gst5, serviceBase, gst18, gst, effectivePct, meterFee, gross}, capex: {cfa, topup, net, paybackY, irrPct, npv, roiX, split: {energy, export, taxDep, itc}}, opex: {enabled, cfa: 0, ppaRate, discomRate, year1Saving, tenureSaving}, battery: {included, chemistry, kwh, addInr, outageHoursServed, verdictBill: YES|MAYBE|NO, verdictResilience}, epc?: {modules, inverters, structure, margin, contingency}}
 bom: {disclaimer, structural: Item[], electrical: Item[]}   // Item {item,spec,qty,unit}
 artifacts: {salesPdf?, engineerPdf?, scenarioUrl, whatsappUrl}
}
DiscomPack {id, state, regulator, tariffRef, status, cycle: MONTHLY|BIMONTHLY, fixed: {p1,p3}, slabs: {from,to|null,rate|null}[], fppa, dutyPct, freeUnits?: {kwh, basis, cliff}, tod?: {block: SOLAR|NORMAL|PEAK|OFFPEAK, from, to, mult?, adderInr?}[], metering: {domestic, ci, settlement, capRule, deemedKw, dtCapPct, exportRate, meterFee: {p1,p3}, networkFee?: {overPctDemand, perKwh}, vnm}}
Pincode {pincode, city, district, state, lat, lon, climate, tier, sunHours?, yieldPerKwp?, soilingPct?, peakC?, discomIds[], defaultDiscom, needsChoice, deemedKw, meterFee, capexMult}
Meta {vintage, from, until, tier: 1|2|3, citation, confidence}   // on every data file
```
`fixtures/`:
- `FIXT` DiscomPack (synthetic): slabs 0-100 @4, 101-300 @8, 301+ @10; fixed p1=100; fppa, duty 0; NET; exportRate 3.5.
- Bhopal 462016: MPMKVVCL, deemedKw 10, meterFee 4000/9000; 12-month climate.
- Synthetic two-DISCOM pincode. MSEDCL pack with `rate: null`.
## Tests
- P1-RT: decode(encode(x)) equals x for URL-safe fields; meter data and PII never enter the URL.
- P1-BAD: invalid pincode, 401 W panel, METER_FILE with length≠35040 are rejected.
- P1-DEF: minimal input gets the defaults above.
- P1-NULL: billing on a null rate fails with `TARIFF_INCOMPLETE`.
## Done
`pnpm gate P1`
<!-- end -->
<!-- file: phases/P2.md -->
# P2 Physics: size → PV → load → dispatch
Needs: P1. Path: `engine-india/src/`.
## Build
1. `sizing/indiaArraySizer.ts`: targetKwp = monthlyKwh×offset / (30.4167×PSH×retention); panels = ceil(1000×targetKwp/panelW); kwp = panels×panelW/1000; roof = panels×glass×roofMult; return grid rows/cols.
2. `pv/indiaPvModel.ts`: 35,040 steps from city 12-month irradiance+temperature; monsoon dip; heat derate to 48°C+; soiling by cleaning cadence (north India 15-30% when rarely cleaned). Multiplicative losses, logged separately. `retention` is for sizing only; do not apply it here too.
3. `load/indiaLoadModel.ts`: all input modes; BILL modes invert the DISCOM tariff (bracket uses midpoint; LT1500=1200, GT8000=10000). Peaks 08-09, ~15:00, 21-23. Watts: 1.5t AC 1200-1500 (COP falls with heat), fan 50-75, fridge 150-300, pump 750-1000, washer 500-700, LED 10, TV 80-120. EV = discrete sessions at charger kW. Geyser diverter 2 kW. Split critical/non-critical; seeded outage mask. METER_FILE parses DISCOM 15/30-min CSV or Green Button XML, browser only.
4. `battery/indiaBatteryDispatch.ts`: SoC floor = max(100−DoD, reserve) on grid; outage may use down to 100−DoD. C-rate and inverter/surge limits. Strategies SELF, TOD, BACKUP, PEAK. ON_GRID with grid down: PV=0, load unserved, PV logged curtailed. HYBRID outage: serve critical, charge from surplus.
## Tests
- P2-540: 3.0 kWp, 540 W → 6 panels, 3.24 kWp.
- P2-610: 3.0 kWp, 610 W → 5, 3.05.
- P2-BILLSIZE: 300 kWh, 100%, PSH 5, 550 W → 5 panels, 2.75 kWp.
- P2-ROOF: 19 panels × 2.573 m² × 1.35 → 66.0 ±0.1 m².
- P2-INV: FIXT bill ₹2600 → 350 kWh ±1.
- P2-ISL: ON_GRID, grid 0, 850 W/m², load 0.6 kW → pv 0, unserved 0.6, curtailed true.
- P2-HYB: HYBRID, grid 0, PV 2, load 0.6, SoC 50% → unserved 0, charge >0.
- P2-EV: 1 car, 2800 kWh/yr, 7.4 kW, NIGHT → peak ≥7 kW, active steps <10%.
- P2-BAL: every step pv+import+discharge = load_served+charge+export (±1e-6); curtailed energy excluded from pv and logged apart.
- P2-RTE: LFP, 1 kWh in → 0.90 ±0.01 kWh out.
- P2-MON: MP fixture Jul+Aug mean daily yield < Apr+May.
- P2-WF: ideal×Π(1−loss) = delivered energy ±0.1%.
- P2-PERF: one year <500 ms in Node; same seed → identical output.
## Done
`pnpm gate P2`
<!-- end -->
<!-- file: phases/P3.md -->
# P3 Money: bill → subsidy → cashflow → verdict
Needs: P2. Path: `engine-india/src/`.
## Build
1. `billing/indiaBillingEngine.ts`: monthly/bimonthly telescopic slabs, fixed charge by phase, FPPA, duty, free-unit cliffs on the pack's stated basis, ToD, export/network fees, demand charge. Modes: NET (bank surplus to settlement, then pay exportRate; block-matched if the pack requires), NET_BILLING, GROSS, VNM (allocation ratio).
2. `finance/indiaCashflowEngine.ts`:
   - CFA: DOMESTIC/RWA, CAPEX, ON_GRID/HYBRID, DCR+ALMM, owner or tenant with NOC, no prior subsidy. Battery earns none. Pro-rata on installed kWp.
   - Scheme: installSubmitDate > installSubmitBy and no ordered extension → CFA 0 + `PMSG_ENDED`. asOf inside pause → `PMSG_PORTAL_PAUSED`. While scheme is live add `PMSG_SLOT_NOT_GUARANTEED` (application cap).
   - GST composite on pre-GST price. A GST-inclusive quote is back-calculated, never taxed twice. Meter fee added after GST.
   - DBT credit after dbtLagDays; loan EMI; degradation, escalation, NPV, IRR, payback.
   - OPEX: CFA 0; PPA vs blended DISCOM rate. C&I only: AD + GST ITC.
   - Expired pack (asOf > until): compute, add `DATA_STALE`.
3. `compare/compareIndiaScenarios.ts`: ON_GRID DCR; ON_GRID non-DCR; HYBRID+LFP (best pack); HYBRID+LEAD; ON_GRID+load shifting. `compareTwoSetups(a,b)`. Battery sweep 0 + catalog packs: saving, self-sufficiency, cycles, payback. Verdict from lifetime saving − price over cautious/expected/favourable: all >0 YES, none >0 NO, else MAYBE; repeat separately including VoLL.
## Tests (asOf 2027-01-15, eligible domestic ON_GRID DCR unless stated)
- P3-CFA: kWp 1.5→45000; 2.5→69000; 3→78000; 6→78000.
- P3-SPL: HP 3 kWp → 85800; HP 1.5 → 49500.
- P3-NODCR: → 0, `NON_DCR`.
- P3-OFF: OFF_GRID → 0, `OFF_GRID`.
- P3-RWA: 100 kWp; 20 homes → 60 kWp, 1080000; 50 homes → 100, 1800000 (no individual plants).
- P3-DL: 3 kWp, quote 180000 → cfa 78000, topup 78000, total 156000, gbi 0.
- P3-DLCLIFF: DL gross 420, self 260, import 160 → bill subsidy false.
- P3-UP: 3 kWp → total 108000.
- P3-END: submit 2027-03-31 → 78000; 2027-04-01 → 0, `PMSG_ENDED`.
- P3-PAUSE: asOf 2026-12-29 → `PMSG_PORTAL_PAUSED`.
- P3-GST: preGst 300000 → 10500 + 16200 = 26700; 8.9%; 326700.
- P3-GSTINC: gross 326700 → preGst 300000.
- P3-MP: 462016, 3 kWp, 1-phase → deemed true, meter 4000, cfa 78000.
- P3-SLAB: FIXT 150/350/700 kWh → ₹900/2600/6100.
- P3-NET: FIXT import 350, export 100 → ₹1700.
- P3-BANK: m1 import 100/export 250 → ₹100; m2 import 300/export 0 → ₹900.
- P3-NB: import 350, export 100 → ₹2250.
- P3-GROSS: use 350, generation 100 @3 → ₹2300.
- P3-FEE: NET, export 2000 kWh, fee 0.75 → ₹1500.
- P3-EMI: 100000, 7%, 60 months → 1980.12 ±0.01.
- P3-OPEX: MP 3 kWp OPEX → cfa 0, PPA and DISCOM rates both present.
- P3-TOD: validator rejects solar mult >0.8 or residential peak <1.1.
## Done
`pnpm gate P3`
<!-- end -->
<!-- file: phases/P4.md -->
# P4 Proposal, BOM, PDF
Needs: P3.
## Build
- `engine-india/src/proposal/indiaProposalEngine.ts`: simulation → `Output`.
- Structural BOM: modules, rails, mid/end clamps, legs (80 µm hot-dip GI, wind-rated). Electrical: inverter, strings within voltage window (cold Voc ≤ inverter max; hot Vmp ≥ MPPT min), ACDB/DCDB+SPD, earthing, lightning arrester, DC/AC cable estimate. Module Voc/Vmp and inverter limits come from `data/catalog`.
- Indicative SVG single-line diagram + layout.
- EPC split per `epcSplitPct`; contingency added on top.
- `packages/proposal-pdf` (`@react-pdf/renderer`): Sales pack ≤12 pages (brand, layout, monthly generation, losses, 25-year CAPEX/OPEX/hybrid, battery, GST, subsidy steps, warnings, tariff citation). Engineer pack 3 pages (BOM, SLD, layout).
- Every engineering page: "Preliminary; needs on-site survey for wind load, shading, final design."
## Tests
- P4-EPC: 1000000 → 500000/120000/250000/130000.
- P4-SCHEMA: output validates for CAPEX, OPEX, BOTH.
- P4-BOM: module qty = panel count; all qty >0.
- P4-STR: each string inside inverter window, else error `STRING_WINDOW`.
- P4-PDF: both PDFs parse; contain total, citation, warnings, disclaimer; page limits hold.
- P4-TIME: both PDFs <10 s.
## Done
`pnpm gate P4`
<!-- end -->
<!-- file: phases/P5.md -->
# P5 Data pipeline
Needs: P3.
## Build (`packages/data-pipeline`)
Each job: fetch → snapshot + SHA-256 → parse → validate → diff → PR. Fail closed; human merge for policy diffs; no runtime scraping. Tiers: 1 statutory/government > 2 science/search APIs > 3 vendors/blogs. Tier 3 never overrides tariff, GST or subsidy.

|job|cadence|sources (tier)|output|gate|
|---|---|---|---|---|
|pincodes|6-monthly|India Post, data.gov.in (1); PM Surya Ghar DISCOM list (1)|`data/pincodes/{prefix3}.json`|36 states/UTs; >1 DISCOM → needsChoice; keep old pincodes|
|tariffs, meter fees|April + each order|SERC orders (1)|`data/discoms/{state}/{id}.json`|two independent extractions; rate diff >0.01 or fee diff >50 → human; slabs contiguous; rate 0-20, fixed 0-1500, fee 0-25000; bills at 150/350/700 within 3% of official calculator; reject drafts|
|subsidy, scheme status|weekly; daily from Feb 2027|MNRE, PM Surya Ghar, PIB, state gazettes (1)|`data/subsidy.json`|end date, cap, pause, extension each cited|
|climate|yearly|PVGIS, Global Solar Atlas (2)|`data/climate/`|yield 1100-1900 kWh/kWp; monsoon check|
|prices|monthly|MNRE benchmark (1), OEM/EPC lists (3)|`data/catalog/`|selling price not MRP; unbundle combos; record GST-inclusive flag; LFP 5.12 kWh 50k-150k|
|vendors|monthly|PM Surya Ghar registered/deactivated (1), dealer locators (3)|`data/vendors/`|zero deactivated; state, city, pincodes set|
|demand|weekly|Search Console (1), Google Trends API alpha or paid SERP API (2); not pytrends|`data/seo/`|drop partial week; shared anchor term across batches|

State order: GJ, MH, UP, RJ, DL, KA, TN, KL, MP, TG, AP, WB.
Check first:
- Hyderabad TSSPDCL was renamed TGSPDCL: one ID, old name as alias. Check any newer Telangana DISCOM's area.
- Delhi 110001 is likely NDMC, not BSES/TPDDL.
- Delhi residential GBI ended (Sep 2026). RJ/WB top-up reports conflict.
- MSEDCL slabs and its 100-unit free threshold are unverified.
## Tests
- P5-SCHEMA: every data file validates and has `Meta`.
- P5-GATES: one bad fixture per gate is rejected.
- P5-TIER: Tier-3 value cannot replace Tier-1.
- P5-DRAFT: draft order is rejected.
- P5-IDEM: same snapshot → identical bytes.
## Done
`pnpm gate P5`; `STATUS.md` lists verified vs `BLOCKED` DISCOMs.
<!-- end -->
<!-- file: phases/P6.md -->
# P6 Web app
Needs: P4, P5 (fixtures suffice for tests).
## Build (`apps/web-nextjs`)
- Server Components by default; `'use client'` only for sliders, worker runner, `RoofArrayCanvas`, CSV parser.
- `workers/indiaSim.worker.ts` + `useIndiaSimulator`.
- Homeowner, 4 steps: (1) pincode → DISCOM choice, phase, load; (2) bill/preset/file, appliances, outages; (3) roof, live panel canvas, ownership, DCR, topology, funding; (4) results: flow strip, 3 day charts (Apr-May peak, Jul-Aug monsoon, Dec-Jan), loss waterfall, battery sweep, setup compare, invoice+subsidy, 25-year ROI, trees, PDF/WhatsApp, installer quotes, assumptions+citation+warnings drawer.
- EPC Pro: branding, price/W, margin calculator, CAPEX/OPEX/hybrid toggle, engineer pack.
- API: GET `/api/geo/pincode/[code]` (`s-maxage=86400, stale-while-revalidate=604800`); POST `/api/simulate`, `/api/proposal/generate` (signed expiring URLs, rate limit), `/api/telemetry/calibrate`.
- `/embed` (params state, city, pincode, discom, theme, accent, lang, mode; height via `INDIA_SOLAR_SIM_HEIGHT` postMessage; "Powered by" link) + `/for-installers/embed`.
- `/for-installers`, `/for-battery-suppliers`: homeowner sees result first; PII released only to the installer they select; city matching needs ≥3 partners.
- Privacy (DPDP): no consumer numbers; meter files stay local, except a separately opted-in profile stripped of dates/IDs.
## Tests (Playwright)
- P6-FLOW: pincode → results → scenario link restores same numbers.
- P6-CHOICE: two-DISCOM pincode blocks until chosen.
- P6-CANVAS: panel rect count = panel count after wattage change.
- P6-LOCAL: without opt-in, CSV upload causes no request carrying its data.
- P6-OPTIN: no telemetry call unless ticked.
- P6-PII: partner gets nothing before selection.
- P6-API: bad body → 400; rate limit → 429.
- P6-EMBED: iframe resizes; params apply.
- P6-A11Y: no serious axe violations; no horizontal scroll at 380 px.
## Done
`pnpm gate P6`
<!-- end -->
<!-- file: phases/P7.md -->
# P7 SEO, GEO, launch
Needs: P6; verified data for each indexed page.
## Routes
|path|keyword|required beyond verified tariff + capsule|
|---|---|---|
|`/solar-subsidy/[state]`|solar subsidy in X|CFA tier, top-up, DISCOM table, ≥4 FAQs|
|`/solar-panel/[city]`|solar panel in X|yield, 2-10 kW gross/net table, meter fees, ≥3 vendors, ≥120 local words|
|`/solar-panel/[city]/[size]` (size = `{2,3,5,10}kw-price`)|NkW price in X|roof/panels, on/hybrid/off price, GST example, ≥120 words|
|`/battery-supplier/[city]`|battery supplier in X|hybrid vs on-grid result, LFP band, ≥3 suppliers, ≥120 words|
|`/discom/[id]/net-metering`|X net metering rules|slabs, mechanism, settlement, deemed limit|
|`/epc-tools/[tool]` (size-calculator, cost-calculator, proposal-builder)|solar tool India|working tool (no tariff needed)|

Also `/housing-society/[city]`, `/commercial-solar/[state]`, `/hybrid-inverter/[city]` (noindex until unique data), `/hi/...` for state and city (native Hindi, hreflang en-IN/hi-IN).
Next.js cannot mix text and a param in one segment (`[kw]kw-price`): use `[size]` and validate it.
## Build
- `seo-gates/passesIndexQualityGate(entity)`: the single gate for `generateStaticParams`, metadata, sitemap. Fail → noindex,follow and not in sitemap; unknown slug → 404.
- Sibling n-gram similarity <0.50; no city-token-swapped sentences; unique title/H1; ≤3 clicks from home.
- SSG/ISR; initial HTML holds H1, a 40-60 word capsule right after it (₹ figure, authority, month-year), tables, open FAQ, JSON-LD (SoftwareApplication, BreadcrumbList; FAQPage, Dataset, ItemList where data exists), all outside Suspense. Numbers computed from data; no hand-written payback claims.
- City H2s: price/subsidy 2-10 kW; GST+meter fee; tariff/banking/feasibility; battery payback incl. when not worth it; subsidy timeline+vendors.
- `robots.ts` from `bots`; repeat private disallows in every named group. Static `/llms.txt`.
- IndexNow on tariff, subsidy, price or new-route changes. Analytics: AI referrers + `utm_source=chatgpt.com`; bot log.
## Tests (offline, mocked)
- P7-THIN: 1 supplier, 45 words → gate false, noindex, not in sitemap.
- P7-SIM: similarity 0.68 → build fails.
- P7-HTML: `/solar-panel/bhopal/3kw-price`, JS off, bot UA → 200, price table + JSON-LD, ≥90% text parity.
- P7-CAP: capsule 40-60 words with ₹ and date.
- P7-ROBOTS: allow-list present; private paths in every group; no banned tokens.
- P7-IDX: tariff event with 14 URLs → one mocked request, 14 URLs.
- P7-UNIQ: no duplicate title/H1; click depth ≤3.
## Deploy checks (`pnpm verify:deploy`, not in gate)
- WAF passes verified AI search bots (user-agent + vendor IP feeds: openai.com/searchbot.json, openai.com/chatgpt-user.json, claude.com/crawling/bots.json, www.perplexity.ai/perplexitybot.json); no 403/challenge.
- TTFB <100 ms, LCP <1.2 s. Search Console, Bing, IndexNow set up; Brave coverage spot-checked.
- Monthly: citation audit on ChatGPT, Claude, Gemini, Perplexity.
## Done
`pnpm gate P7` + `pnpm verify:deploy`
<!-- end -->
