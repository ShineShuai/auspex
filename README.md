# auspex

BaZi / five-element analysis and Chinese name scoring. Static web app (zh/en), TypeScript + Vite + Preact.
Charts with analysis modules (tally, strength, 扶抑, 调候, relations, pillar extras (纳音, 空亡, 十二长生, 胎元, 命宫), luck pillars; export as JSON, text or print), a lunar-calendar birth input
with city search, a compare view, and name scoring and suggestions. Design: `docs/DESIGN.md`; rules, ownership and
contracts: `docs/PROTOCOL.md`; per developer: `docs/design-A.md`, `docs/design-B.md`, `docs/next-A.md`, `docs/next-B.md`;
how to extend: `docs/EXTENDING.md`.

## Develop

```
npm ci
npm run dev        # dev server
npm test           # Vitest (unit, golden, differential, data checks)
npm run verify:data  # data checks only
npm run lint       # Biome (npm run format to autofix)
npm run build      # tsc --noEmit + vite build -> dist/
npm run bench      # suggest benchmark (run by hand)
npm run check:patch -- <A|B|integrator> <patch> [--hot]   # may this patch touch these files?
```
Node version: see `.nvmrc` (24).

## Deploy (GitHub Pages)

1. Settings -> Pages -> Source: **GitHub Actions**.
2. Push to `main`: `ci.yml` lints, tests, builds and deploys.
   The build uses a relative base, so it works at `/<repo>/` and at a custom domain root.

If local `npm` fails TLS behind a VPN or proxy, set `NODE_EXTRA_CA_CERTS` to its CA bundle.
CI does the authoritative install.

## Data policy and licence

Python is for offline generators in `tools/` only. Fixtures: synthetic or public figures only.

The source code is MIT-licensed (`LICENSE`). The data keeps the terms of its sources
(`THIRD_PARTY_NOTICES*.md`, `data/PROVENANCE*.md`). `data/chars-names.json` is CC BY-NC-SA 4.0
(attribution, non-commercial, share-alike), so the app may not be used commercially while it ships that file.
