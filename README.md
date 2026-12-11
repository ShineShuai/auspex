# auspex

BaZi / five-element analysis and Chinese name scoring. Static web app (zh/en), TypeScript +
Vite + Preact. Status: M4 (analysis modules: tally, strength, 扶抑, simplified 调候, relations, luck pillars), Round 0
(baseline for parallel work) and Dev A's Rounds 1-2 (city search, lunar-calendar engine and input, luck `days` method, exact 虚岁, compare view). Design: `docs/DESIGN.md` (shared) and `docs/design-A.md`, `docs/design-B.md`; rules, ownership and
contracts: `docs/PROTOCOL.md`; plan and state per developer: `docs/next-A.md`, `docs/next-B.md`; how to extend: `docs/EXTENDING.md`.

## Develop

```
npm ci
npm run dev        # dev server
npm test           # Vitest (unit, golden, differential, data checks)
npm run verify:data  # data checks only
npm run lint       # Biome (npm run format to autofix)
npm run build      # tsc --noEmit + vite build -> dist/
npm run check:patch -- <A|B|integrator> <patch> [--hot]   # may this patch touch these files?
```
Node version: see `.nvmrc` (24).

## Deploy (GitHub Pages)

1. Settings -> Pages -> Source: **GitHub Actions**.
2. Push to `main`: `ci.yml` lints, tests, builds and deploys.
   The build uses a relative base, so it works at `/<repo>/` and at a custom domain root.

If local `npm` fails TLS behind a VPN or proxy, set `NODE_EXTRA_CA_CERTS` to its CA bundle.
CI does the authoritative install.

## Data policy

Python is for offline generators in `tools/` only. Fixtures: synthetic or public figures only.
No license file yet: add one before accepting contributions.
