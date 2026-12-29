# auspex

BaZi / five-element analysis and Chinese name scoring. Static web app (zh/en), TypeScript + Vite + Preact. It works offline once opened (a service worker saves the build).
Charts with analysis modules (tally, strength, 扶抑, 调候, relations, pillar extras (纳音, 空亡, 十二长生, 胎元, 命宫), luck pillars; export as JSON, text or print), a lunar-calendar birth input
with city search, a compare view, and name scoring and suggestions. Design, rules and how to extend:
`docs/DESIGN.md`; open items: `docs/TODO.md`.

## Develop

```
npm ci
npm run dev        # dev server
npm test           # Vitest (unit, golden, differential, data checks)
npm run verify:data  # data checks only
npm run lint       # Biome (npm run format to autofix)
npm run build      # tsc --noEmit + vite build -> dist/
npm run bench      # suggest benchmark (run by hand)
npm run budget     # size of every file of dist/ against tools/size-budget.json (after npm run build); budget:update rewrites it
```
Node version: see `.nvmrc` (24).

## Deploy

| Site                                       | Gets                       | By       |
| ------------------------------------------ | -------------------------- | -------- |
| GitHub Pages (staging)                     | every push to `main`       | `ci.yml` |
| https://auspex.vintoshine.com (production) | a clean checkout of `main` | hand     |

Production is a Cloudflare Worker that only serves files (`tools/deploy/`).

Once: the zone `vintoshine.com` must have no DNS record named `auspex`. In the Cloudflare dashboard, turn on "Always
Use HTTPS" and keep Rocket Loader off for this host. Then sign in:

```
(cd tools/deploy && npm ci --ignore-scripts && npx wrangler login)
```

Each release, after CI is green on `main`:

```
git switch main && git pull --ff-only
npm ci && npm ci --ignore-scripts --prefix tools/deploy
npm run release --prefix tools/deploy
```

`release` refuses uncommitted changes, builds and deploys. In `tools/deploy`, `npx wrangler rollback` goes back one
deployment, and `npm run preview` serves `dist/` as production does.

Not in use yet: `production.yml` releases the CI build from GitHub. It needs an account API token (Workers **Editor**,
and **Workers Routes Write** for the zone) as the secret `CLOUDFLARE_API_TOKEN` of an environment `production` that
only `main` may use, with the variable `CLOUDFLARE_ACCOUNT_ID`.

If local `npm` fails TLS behind a VPN or proxy, set `NODE_EXTRA_CA_CERTS` to its CA bundle.
CI does the authoritative install.

## Data policy and licence

Python is for offline generators in `tools/` only. Fixtures: synthetic or public figures only.

The source code is MIT-licensed (`LICENSE`). The data keeps the terms of its sources
(`THIRD_PARTY_NOTICES.md`, `data/PROVENANCE.md`). `data/chars-names.json` is CC BY-NC-SA 4.0
(attribution, non-commercial, share-alike), so the app may not be used commercially while it ships that file.
