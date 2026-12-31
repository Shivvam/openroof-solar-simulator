# OpenRoof

**Open source solar BESS proposal maker**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7_strict-3178C6.svg)](https://www.typescriptlang.org/)

Open source rooftop solar, LFP battery (BESS), PM Surya Ghar subsidy, GST, DISCOM net-metering, and EPC proposal maker for India. Powered by a pure TypeScript **35,040-step (15-minute IST)** simulation engine and packaged as a single **Next.js 15 App Router** repository.

**Free · No login or paywall · Privacy-first (DPDP-aligned) · Zero fabricated data**

## Contents

- [Features](#features)
- [Core Principles](#core-principles)
- [Quick Start](#quick-start)
- [Scripts](#scripts)
- [Deployment & Environment Variables](#deployment--environment-variables)
- [API Reference](#api-reference)
- [Architecture](#architecture)
- [Data Coverage & Verification Status](#data-coverage--verification-status)
- [Contributing](#contributing)
- [Adding a Blog Post](#adding-a-blog-post)
- [Security & Privacy](#security--privacy)
- [Attribution & License](#attribution--license)

## Features

- **BESS-First Solar + Storage Sizing**: Evaluates solar-only and LFP battery packs (`2.56–15.36 kWh`) side by side, separating bill-only payback from outage-resilience value and backup runtime.
- **Dynamic Pincode & DISCOM Tariff Engine**: Resolves 6-digit Indian pincodes (including multi-DISCOM areas) and models telescopic, non-telescopic, flat, consumption-group, and hybrid-cliff slabs, fixed charges, surcharges, and electricity duty across 8 states/UTs.
- **PM Surya Ghar Subsidy & GST Modeling**: Tracks central CFA caps, scheme pause/reopen dates, statutory vs practical DBT lags, state top-ups, and CBIC composite GST (`70:30` solar `8.9%` effective; standalone LFP battery `18%` HSN 8507).
- **Dual-Pack A4 PDF Proposals**: Generates and previews a 3-page **Customer Sales Pack** (pricing, GST, subsidy, losses, 25-year payout schedule) and a 3-page **Engineer Pack** (preliminary BOM, Single-Line Diagram, array layout) via `@react-pdf/renderer`.
- **Lean Markdown Blog & SEO/AEO**: Zero-dependency Markdown blog (`content/blog/*.md`) with search, tag filters, FAQ/Article JSON-LD, dynamic OpenGraph/Twitter images, `sitemap.xml`, `robots.txt`, and `llms.txt` endpoints.
- **Embeddable Widget**: Responsive iframe widget at `/embed` with height reporting and permissive `frame-ancestors *` header configured in `vercel.json`.
- **Drafting-Sheet UI**: Warm paper canvas, graphite ink, single Solar Oxide accent, tabular monospace units, mobile-responsive (`320px–1440px`), and `prefers-reduced-motion` aware.

## Core Principles

1. **Zero Fabrication**: Missing tariffs, fees, BIS certifications, or vendor counts remain `null` or `BLOCKED` and are never guessed. Regional SEO pages fail closed (`noindex,follow`) until backed by Tier-1 SERC orders and verified local vendor coverage.
2. **Pure, Deterministic Simulation**: `packages/engine-india` contains no DOM, filesystem, network, wall-clock, or unseeded randomness calls. Dates are passed explicitly as `asOf`; INR rounding occurs only at invoice/bill line boundaries.
3. **Privacy by Default (DPDP)**: Smart-meter CSV / Green Button XML files are parsed in the browser. Optional consumer names appear only on the preview/PDF and are excluded from databases and shareable links.
4. **Offline-Verifiable CI**: Automated test and provenance gates run completely offline using frozen/synthetic fixtures. Live URL and deployment checks are separated into opt-in scripts.

## Quick Start

**Prerequisites:** Node.js `>=20` and `npm`.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

To run a production build locally:

```bash
npm run build
npm start
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production Next.js app |
| `npm start` | Serve the production build |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Enforce `packages/engine-india` purity rules and the 300-line file limit |
| `npm test` | Run the Vitest test suite |
| `npm run gate -- P7` | Run `typecheck`, `lint`, Vitest, and verify required phase test IDs (`P0–P7`) |
| `npm run verify:data` | Offline provenance check (canonical SHA-256 + tier domain allow-list across 68 tracked files) |
| `npm run verify:data:live` | Same provenance check plus live HTTPS status and content hash checks on source URLs |
| `DEPLOY_URL=https://your-domain npm run verify:deploy` | Live check for AI search bot access and TTFB on a deployed instance |

> **Note:** CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run gate -- P7`, and `npm run build` on Node.js 22 for every push and pull request.

## Deployment & Environment Variables

Deploy directly to Vercel using default Next.js settings (`Framework: Next.js`, `Root Directory: .`, `Install: npm install`, `Build: npm run build`). Security and caching headers are preconfigured in `vercel.json`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PROPOSAL_SECRET` | **Yes (production)** | HMAC-SHA256 secret used to sign expiring stateless PDF URLs (`/api/proposal/[id]`). Falls back to an insecure development placeholder if unset. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical base URL for metadata, `sitemap.xml`, `robots.txt`, and JSON-LD (defaults to `https://indiasolarsim.in`). |
| `NEXT_PUBLIC_OBJECTION_EMAIL` | Optional | Recipient address for the **Raise an Objection** `mailto:` link on `/data-sources`. |
| `DEPLOY_URL` | Script only | Target URL for `npm run verify:deploy`. |

## API Reference

| Method & Path | Purpose | Notes |
| --- | --- | --- |
| `GET /api/geo/pincode/[code]` | Resolve a 6-digit Indian pincode to location and DISCOM candidate(s) | `400` invalid, `404` unknown; cached (`s-maxage=86400`) |
| `POST /api/simulate` | Run a 35,040-step solar + BESS simulation validated by `InputSchema` | Rate-limited (30 req/min/IP); `422` if DISCOM tariff is incomplete |
| `POST /api/proposal/generate` | Validate input and return signed Sales/Engineer PDF URLs + WhatsApp link | Rate-limited (5 req/min/IP); 15-minute TTL; strips raw interval arrays |
| `GET /api/proposal/[id]` | Render and stream an A4 PDF (`pack=sales\|engineer`, `exp`, `p`, `sig`) | Verifies timing-safe HMAC signature and expiration (`403` on failure) |
| `POST /api/telemetry/calibrate` | Accept optional anonymized load-shape telemetry | Strictly opt-in (`optIn: true` required) |

## Architecture

```text
src/
  app/                      # Next.js 15 App Router pages, API routes, OG images, sitemap/robots/llms.txt
    solar-panel/            # Dynamic city/pincode pricing hub + [city]/[size]
    discom/                 # DISCOM net-metering hub + [id]/net-metering
    solar-subsidy/[state]/  # State PM Surya Ghar subsidy guides (+ /hi/ Hindi routes)
    epc-tools/[tool]/       # Dedicated calculator and proposal builder pages
    blog/                   # Markdown blog index and [slug] articles
    data-sources/           # Live provenance ledger & data-correction submission view
    embed/                  # Auto-resizing iframe embed widget
    api/                    # geo/pincode, simulate, proposal/generate, proposal/[id], telemetry
  components/               # Simulator UI, PDF preview, charts, blog renderer, JSON-LD
  lib/                      # Route handlers, HMAC signing, rate limiter, blog parser, SEO metadata
  workers/                  # Browser Web Worker for non-blocking simulation runs
content/blog/               # Markdown blog posts with YAML frontmatter
packages/
  engine-india/             # Pure TS physics, billing, subsidy, GST, comparison & v2 engine
  proposal-pdf/             # @react-pdf/renderer Sales Pack & Engineer Pack generators
  data-pipeline/            # Tier-1/2/3 ingestion helpers, canonical JSON & SHA-256 utilities
  seo-gates/                # Index quality gates, n-gram checks, robots/llms.txt builders
data/                       # DISCOM v2 packs, 36 pincode shards, subsidy, catalogs & provenance.json
fixtures/                   # Synthetic and frozen offline test fixtures
ref/                        # Reference constants (constants.json, constants_v2.json)
scripts/                    # gate, lint, verify-data, verify-deploy & pincode shard builder
tests/                      # Integration, SEO coverage, blog, pincode & provenance tests
```

## Data Coverage & Verification Status

Full live provenance ledger is published at **`/data-sources`** and audited in `data/provenance.json` (**68 tracked files**, vintage `2026-12-30`).

### DISCOM Tariff Packs (`data/discoms/v2/`)

**20 / 21 simulatable** across 8 states/UTs:

| State / UT | DISCOM IDs | Status |
| --- | --- | --- |
| **DL** | `BSES_RAJDHANI`, `BSES_YAMUNA`, `TPDDL`, `NDMC` | 3 active · `NDMC` **BLOCKED** (`null` live PPAC) |
| **GJ** | `DGVCL`, `MGVCL`, `PGVCL`, `UGVCL` | Active |
| **KA** | `BESCOM`, `CESC_MYS`, `GESCOM`, `HESCOM`, `MESCOM` | Active |
| **KL** | `KSEB` | Active |
| **MH** | `MSEDCL` | Active |
| **MP** | `MPMKVVCL`, `MPPKVVCL`, `MPPooKVVCL` | Active |
| **TG** | `TGNPDCL`, `TGSPDCL` | Active |
| **TN** | `TNPDCL` | Active |

Pincode resolution covers **36** 3-digit prefix shards under `data/pincodes/`.

### Policy, Tax, Emissions & Catalog Basis

| Domain | Source / Value | Status |
| --- | --- | --- |
| **PM Surya Ghar cap & count** | 1,00,00,000 cap (72L direct + 28L ULA); `96,77,338` apps as of 28 Dec 2026 (`PIB PRID 2351419`, `pmsuryaghar.gov.in`) | Tier 1 · HIGH |
| **Scheme timeline** | Pause `2026-12-18` → reopen `2027-01-04`; vendor reg. paused `2026-12-22` (25% queue cap); mode-switch lock `2026-12-31`; Give-It-Up `2027-01-01`; inverter update `2027-01-15`; JanSamarth cutoff `2027-02-28`; close `2027-03-31` | Verify primary OM PDF |
| **DBT payout lag** | 15 days statutory SLA (MNRE Clause 6(t)) / ~45 days practical | Active |
| **GST (CBIC Notif. 9/2025-IT(Rate))** | 70:30 solar composite (`8.9%` effective); standalone LFP battery `18%` (HSN 8507) | Active |
| **State top-ups** | Active: `DL`, `UP`, `TN` · Opt-in / pending GR: `GJ`, `BR`, `MH` (SMART), `RJ`, `WB` · Central only: `MP`, `KA`, `KL`, `TG`, `AP`, `PB`, `UK`, `HP` | Audited |
| **Loans** | JanSamarth (`HIGH`); SBI flagged for live verification | Mixed |
| **Modules (`data/catalog/electrical.json`)** | Waaree ALMM List-II domestic cell (DCR eligible); SKU-level `almmList1ModelId` pending (`null`) | Pending IDs |
| **Inverters** | Solis (on-grid), Deye (hybrid); BIS CRS R# is `null` (`BLOCKED_VERIFICATION`) pending `crsbis.in` lookup | Blocked |
| **Batteries (`data/catalog/prices.json`)** | Item-level GST flags (`INCL_GST` vs `UNKNOWN`); Loom SKU GST flags & Aqueouss `15.36 kWh` listing unverified | Mixed |
| **Grid emissions (`ref/constants_v2.json`)** | CEA `v22.0 (Aug 2026, FY 2025-26)`: `0.675 kg CO₂/kWh` weighted avg (`0.705` combined margin) | Active |

## Contributing

Contributions to the simulation engine, UI, PDFs, tests, and tariff/policy data are welcome.

### Code Contributions

1. Keep `packages/engine-india` pure (enforced by `npm run lint`: no `window`, `document`, `fetch`, `node:fs`, `Date.now`, or `Math.random`).
2. Keep TypeScript/TSX source files under **300 lines** (enforced by `npm run lint`).
3. Never hardcode tariffs, subsidies, or vendor prices in code; read them from `data/` or `ref/`.
4. Never edit golden test expectations just to make a test pass — document suspected errors as `BLOCKED`.
5. Run the full offline check before opening a PR:

```bash
npm run lint && npm run typecheck && npm test && npm run verify:data && npm run gate -- P7
```

### Data Corrections & Objections

Tariff orders, subsidies, GST notifications, and OEM specs change frequently. To report or fix inaccurate data:

1. Use the **Raise an Objection (Email)** action on `/data-sources` (when `NEXT_PUBLIC_OBJECTION_EMAIL` is configured), **or**
2. Open a Pull Request editing the relevant JSON under `data/discoms/v2/<STATE>/<DISCOM>.json`, `data/pincodes/<PREFIX>.json`, `data/subsidy.json`, `data/catalog/`, or `ref/constants_v2.json`, and run `npx tsx scripts/verify-data.ts --write` to update canonical SHA-256 hashes in `data/provenance.json`.
   - Always include a **primary HTTPS source URL** (SERC order PDF, MNRE/PIB release, CBIC notification, or OEM datasheet), effective dates (`from`/`until`), and `vintage`.
   - Leave unverified values as `null` with a `BLOCKED` note rather than estimating.

```markdown
### Data Source Correction / Objection
- **File(s) changed:** `data/...`
- **DISCOM / State / Item:**
- **Old value -> New value:**
- **Primary source URL:** (official SERC order / MNRE OM / CBIC notification / OEM sheet)
- **Effective date & vintage:**
- **Checks run:** `npm run lint && npm run typecheck && npm test && npm run verify:data`
```

## Adding a Blog Post

Add a Markdown file at `content/blog/<slug>.md`:

```markdown
---
title: "Your Guide Title"
description: "One-line summary for listings, OG cards, and search."
author: "Your Name"
date: "2026-12-31"
status: "published" # or "draft"
tags: ["Solar", "Subsidy"]
---

Write clean GFM markdown (headings, tables, lists, code blocks, quotes, links).
```

Published posts automatically appear on `/blog`, generate `/blog/<slug>` routes with `BlogPosting` + `BreadcrumbList` JSON-LD and `article` OpenGraph metadata, and are included in `sitemap.xml`.

## Security & Privacy

- Always set a strong random `PROPOSAL_SECRET` in production; signed PDF URLs expire after 15 minutes and are verified with `crypto.timingSafeEqual`.
- Smart-meter interval arrays are parsed client-side and stripped from signed PDF payloads.
- Consumer names are optional, ephemeral, and stripped from shareable `?s=` and WhatsApp URLs.
- Telemetry (`POST /api/telemetry/calibrate`) requires explicit opt-in and sends load shapes only.
- Rate limits are currently in-memory per process; consider adding a shared store (e.g., Redis/edge KV) for multi-instance production deployments.

## Attribution & License

Licensed under the **Apache License, Version 2.0** — see [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE).

- This repository forks [`michaelversluis/energysimulator-engine`](https://github.com/michaelversluis/energysimulator-engine) at commit `3d75cba5755742862056611b4f449e618456cca4` (v0.10.0, Apache-2.0).
- **OpenRoof** is an independent project and is not affiliated with Energy Simulator or W.V.E. B.V. The upstream names and logos are not covered by the Apache-2.0 license.
- Tier-3 interim pincode seed shards (`data/pincodes/*.json`) incorporate district-level pincode lists and centroids compiled by Prashant Sinha (Creative Commons Attribution-ShareAlike), with Tier-1 anchor records sourced from official government/SERC/DISCOM publications. Full change log and attributions: [`ATTRIBUTIONS_AND_CHANGES.md`](./ATTRIBUTIONS_AND_CHANGES.md).
