# OpenRoof — Open source solar BESS proposal maker: agent rules
Fork `michaelversluis/energysimulator-engine` (Apache-2.0) into an India-only solar, battery and EPC-proposal platform.

## Load only
This file + `phases/P<n>.md` for the current phase + the keys you need from `ref/constants.json`. Never load other phases.

## Phases (strict order)
P0 fork+harness · P1 contracts · P2 physics · P3 money · P4 proposal · P5 data · P6 web · P7 SEO/GEO/launch

## Loop
1. Read `docs/STATUS.md`, then the phase file.
2. Write the listed tests first; test name starts with its ID.
3. Implement until `pnpm gate P<n>` exits 0.
4. Append to `docs/STATUS.md`: phase, commit, gate result, open `BLOCKED` items (max 5 lines). Commit. Continue to the next phase.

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
