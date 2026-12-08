# auspex

BaZi / five-element analysis and Chinese name scoring. Static web app (zh/en), TypeScript +
Vite + Preact. Status: M4 (analysis modules: tally, strength, 扶抑, simplified 调候, relations, luck pillars). Design:
`docs/DESIGN.md`; hand-off and next steps: `docs/NEXT.md`.

## Develop

```
npm ci
npm run dev        # dev server
npm test           # Vitest (unit, golden, differential, data checks)
npm run verify:data  # data checks only
npm run lint       # Biome (npm run format to autofix)
npm run build      # tsc --noEmit + vite build -> dist/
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
