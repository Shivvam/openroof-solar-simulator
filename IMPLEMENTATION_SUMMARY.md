# Implementation Summary: India Solar Sim

## Verification vs BUILD.md & /docs
- Core engine (`packages/engine-india`), PDF renderer (`packages/proposal-pdf`), data-pipeline gates (`packages/data-pipeline`), and SEO/GEO gates (`packages/seo-gates`) pass `npm run gate -- P7` (69/69 IDs).
- Previously `apps/web-nextjs` was **not** a runnable/deployable Next.js app (no `next`/`react-dom`, no `layout.tsx`, stub `page.tsx`, broken signed PDF URL with no download route, missing P7 routes).
- Repo is now a **single, self-contained, npm-based Next.js 15 (App Router) + React 19 repository** at root, directly deployable to Vercel with zero monorepo Root Directory setup.

## Phase Status
| Phase | Status | Tests passed/total | Notes |
|---|---|---|---|
| P0 | PASS | 3/3 | Upstream vendored, `LICENSE`/`NOTICE` intact, `docs/audit.md` |
| P1 | PASS | 7/7 | Zod contracts, URL codec, fixtures |
| P2 | PASS | 20/20 | 35,040-step PV/load/dispatch/sizing physics |
| P3 | PASS | 42/42 | Slabs, Net/Net-Billing/Gross/ToD, CFA, GST, EMI/IRR/NPV |
| P4 | PASS | 48/48 | Proposal, BOM, string window, SLD SVG, Sales & Engineer PDFs |
| P5 | PASS | 53/53 | SHA-256 snapshot + tier-merge + Tier-1/2/3 validation gates |
| P6 | PASS | 62/62 | Root Next.js 15 app, 4-step wizard, EPC Pro, Worker, APIs, stateless PDF route, `/embed` |
| P7 | PASS | 69/69 | All P7 routes, `passesIndexQualityGate`, `robots.txt`, `sitemap.xml`, `llms.txt`, Hindi routes |

## What Was Built / Changed
- Flattened `apps/web-nextjs` into root `src/` (`src/app`, `src/components`, `src/lib`, `src/workers`) and `tests/p6.test.ts`; removed `pnpm-workspace.yaml`, `pnpm-lock.yaml`, and `workspace:*` specs in favor of `npm` + `package-lock.json`.
- Upgraded React to v19 (`react@19`, `react-dom@19`) to match Next.js 15 and `@react-pdf/renderer` (resolving React #31 on serverless PDF generation).
- Added `next.config.mjs`, `vercel.json`, `README.md`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/not-found.tsx`, `src/app/sitemap.ts`, updated `tsconfig.json`, `vitest.config.ts`, `scripts/gate.ts`, `scripts/lint.ts`, and `.github/workflows/ci.yml`.
- Implemented `runRichSimulation` (`packages/engine-india/src/proposal/detailView.ts`) for 3-season day profiles, battery sweep, Setup A vs B compare, 25-yr cashflow, and SLD/layout SVGs.
- Built 4-step Homeowner Simulator + EPC Pro toggle (`SolarSimulatorApp.tsx`, `SimulatorSteps.tsx`, `ResultsDashboard.tsx`, `SeasonDayChart.tsx`), local CSV/Green Button XML parser (`meterParser.ts`), and Web Worker hook (`useIndiaSimulator.ts`).
- Implemented stateless HMAC-signed PDF downloads at `GET /api/proposal/[id]` (verified live: Sales PDF 5,624 B `%PDF`, Engineer PDF 6,475 B `%PDF`, tampered sig HTTP 403).
- Added P7 App Router pages: `/solar-subsidy/[state]`, `/solar-panel/[city]`, `/solar-panel/[city]/[size]`, `/battery-supplier/[city]`, `/discom/[id]/net-metering`, `/epc-tools/[tool]` (SSG), `/for-installers/embed`, `/housing-society/[city]`, `/commercial-solar/[state]`, `/hybrid-inverter/[city]`, `/hi/solar-subsidy/[state]`, `/hi/solar-panel/[city]`.

## Verification Results (commands actually run)
- `npm run gate -- P7`: PASS (`tsc --noEmit`, `lint` OK, 69/69 IDs verified).
- `npm run build`: PASS (`next build`, 17/17 static pages generated, 0 errors).
- `npm start` smoke test: `/` 200, `/solar-panel/bhopal/3kw-price` 200 (`noindex, follow` + JSON-LD), unknown city/size 404, `/sitemap.xml` includes only gate-passing `/epc-tools/*`, `/api/geo/pincode/462016` 200 (`s-maxage=86400`), `/api/simulate` 200, `/api/proposal/generate` + both PDFs 200 `%PDF`, bad sig 403, `/embed` 200 (`theme=dark`, `lang=hi`, `Powered by`).

## BLOCKED Data Items & Unverified Constants
- `ref/constants.json`: inherited from spec v4; confirm against Tier-1 sources before production.
- `sizing.glassSqm["400"]` is `null` (fallback `1.95` in `constants.ts`).
- DISCOM packs `MPMKVVCL`, `TGSPDCL` (alias `TSSPDCL`), `MSEDCL` (`rate: null`), Delhi `110001` NDMC mapping, `TN`/`RJ`/`WB`/`MP` state top-ups.
- `data/catalog/electrical.json` OEM Voc/Vmp & MPPT windows (Tier-3 reference).
- Full 36-state/UT pincode, climate, vendor (≥3/city), price, and search-demand datasets not yet fetched.

## Not Done
- Live Playwright + axe-core browser E2E suite (P6 currently verified via Vitest contract tests + `next start` HTTP smoke tests).
- Real Tier-1/Tier-2 ingestion jobs for the 12 priority states.
- `npm run verify:deploy` not run (nothing deployed yet).

## Next Actions for Human
1. Push to GitHub and import into Vercel (`npm install`, `npm run build`, Root Directory `.`); set `PROPOSAL_SECRET` and `NEXT_PUBLIC_SITE_URL`.
2. Fetch and dual-extract Tier-1 SERC tariff orders and PM Surya Ghar orders; replace fixture data and flip verified entities to `verifiedTariff: true` with `vendorCount >= 3`.
3. Run Playwright + axe-core E2E against the deployed URL and run `DEPLOY_URL=... npm run verify:deploy`.
