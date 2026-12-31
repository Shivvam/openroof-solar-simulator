# Attributions and Changes

This repository forks [michaelversluis/energysimulator-engine](https://github.com/michaelversluis/energysimulator-engine)
at commit `3d75cba5755742862056611b4f449e618456cca4` (v0.10.0), licensed under Apache-2.0.
Original `LICENSE` and `NOTICE` are preserved byte-identical in the repository root.
This project is **OpenRoof** (open source solar BESS proposal maker) and does not claim to be Energy Simulator or W.V.E. B.V.

## Changes from upstream
- P0: Vendored upstream snapshot in `vendor/energysimulator-engine/`, added monorepo layout, `docs/audit.md`, `scripts/gate.ts`, CI workflow.
- P1–P7: Added India-specific packages (`engine-india`, `proposal-pdf`, `seo-gates`, `data-pipeline`) and `apps/web-nextjs`.
- Single-repo Next.js 15 consolidation: Promoted `apps/web-nextjs` to root `src/` with `npm`, React 19, `vercel.json`, interactive 4-step simulator + EPC Pro UI, stateless signed PDF route, and P7 App Router pages.
- Pincode shards (Tier-3 interim seed, CC BY-SA): `data/pincodes/*.json` incorporates district-level pincode lists and centroids from `indian.districts.geocoded.pincode.json` (compiled by Prashant Sinha, hosted via [VinayaSathyanarayana gist](https://gist.github.com/VinayaSathyanarayana/7d4e61430936e2fa08388465fd46cb98), licensed under Creative Commons Attribution-ShareAlike). Tier-1 R1 anchor records (`110001`, `110009`, `110019`, `110032`, `462016`, `500001`) remain sourced from official government/SERC/DISCOM/Global Solar Atlas documents.
