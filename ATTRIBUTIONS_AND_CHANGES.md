# Attributions and Changes

This repository forks [michaelversluis/energysimulator-engine](https://github.com/michaelversluis/energysimulator-engine)
at commit `3d75cba5755742862056611b4f449e618456cca4` (v0.10.0), licensed under Apache-2.0.
Original `LICENSE` and `NOTICE` are preserved byte-identical in the repository root.
This project is **India Solar Sim** and does not claim to be Energy Simulator or W.V.E. B.V.

## Changes from upstream
- P0: Vendored upstream snapshot in `vendor/energysimulator-engine/`, added monorepo layout, `docs/audit.md`, `scripts/gate.ts`, CI workflow.
- P1–P7: Added India-specific packages (`engine-india`, `proposal-pdf`, `seo-gates`, `data-pipeline`) and `apps/web-nextjs`.
- Single-repo Next.js 15 consolidation: Promoted `apps/web-nextjs` to root `src/` with `npm`, React 19, `vercel.json`, interactive 4-step simulator + EPC Pro UI, stateless signed PDF route, and P7 App Router pages.
