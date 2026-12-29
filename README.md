# India Solar Sim

Single, self-contained **Next.js 15 (App Router)** repository for India-only rooftop solar, battery (LFP vs Lead-Acid), PM Surya Ghar subsidy, 70:30 composite GST, DISCOM net-metering, and dual-pack PDF proposal generation. Deployable directly to **Vercel** with `npm` (zero monorepo setup or Root Directory changes required).

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build (`next build`) |
| `npm start` | Serve production build (`next start`) |
| `npm run gate -- P7` | Run TypeScript check, pure-engine/line-limit lint, Vitest, and verify all 69 P0–P7 test IDs |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Enforce `packages/engine-india` purity bans & 300-line file limit |
| `npm test` | Run Vitest unit/integration suite |
| `DEPLOY_URL=https://your-domain npm run verify:deploy` | Live bot/TTFB deployment check |

## Vercel Deployment

1. Push this repo to GitHub/GitLab/Bitbucket.
2. Import into Vercel with defaults (`Framework: Next.js`, `Root Directory: .`, `Install: npm install`, `Build: npm run build`).
3. Optional environment variables:
   - `PROPOSAL_SECRET`: HMAC secret for stateless expiring PDF download URLs (`/api/proposal/[id]`).
   - `NEXT_PUBLIC_SITE_URL`: Canonical base URL for metadata, `sitemap.xml`, and `robots.txt`.

## Architecture

- `src/app/` — Next.js App Router pages, API route handlers (`/api/geo/pincode/[code]`, `/api/simulate`, `/api/proposal/generate`, `/api/proposal/[id]`, `/api/telemetry/calibrate`), `/embed`, `/epc-tools/[tool]`, SEO/GEO routes, `robots.ts`, `sitemap.ts`, `llms.txt`.
- `src/components/` — Interactive 4-step Homeowner Simulator, EPC Pro mode, live `<RoofArrayCanvas />`, 3-season day chart, monthly/loss charts, Results Dashboard.
- `packages/engine-india/` — Pure TypeScript 35,040-step (15-min IST) sizing, PV, load, dispatch, billing, subsidy/GST/cashflow, compare, and proposal engine.
- `packages/proposal-pdf/` — `@react-pdf/renderer` Customer Sales Pack and 3-page Engineer Pack (BOM, SLD, layout).
- `packages/data-pipeline/` — SHA-256 snapshot, tier-merge, and Tier-1/2/3 ingestion validation gates.
- `packages/seo-gates/` — Shared `passesIndexQualityGate`, n-gram similarity, Answer Capsule validator, `robots.txt`/`llms.txt`, IndexNow client.
- `fixtures/`, `data/`, `ref/` — Bundled constants and synthetic/reference datasets.

## Data Honesty Notice

Tariffs, meter fees, state top-ups, vendor directories, and OEM electrical specs bundled in this repo are **fixture / reference data** marked `FIXTURE` or `LOW` confidence. Regional SEO routes fail closed (`noindex,follow` and excluded from `sitemap.xml`) until Tier-1 SERC orders and ≥3 verified local vendors are populated. See `IMPLEMENTATION_SUMMARY.md` and `STATUS.md` for open `BLOCKED` items.

## Attribution & License

Apache-2.0. See `LICENSE`, `NOTICE`, and `ATTRIBUTIONS_AND_CHANGES.md`.
