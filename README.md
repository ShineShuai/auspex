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
```
Node version: see `.nvmrc` (24).

## Deploy

| Site                                       | Gets                              | By               |
| ------------------------------------------ | --------------------------------- | ---------------- |
| GitHub Pages (staging)                     | every push to `main`              | `ci.yml`         |
| https://auspex.vintoshine.com (production) | a build that staging got, by hand | `production.yml` |

The build uses a relative base, so the same files work at `/<repo>/` and at a domain root.

```
gh workflow run production.yml                  # the latest green build of main
gh workflow run production.yml -f run=<run-id>  # an older one (artifacts are kept 90 days)
```

Production is a Cloudflare Worker that only serves files (`tools/deploy/`). One-time setup:

1. GitHub: Settings -> Pages -> Source: **GitHub Actions**.
2. Cloudflare: make sure that the zone `vintoshine.com` has no DNS record named `auspex`, then deploy once by hand. This
   creates the Worker, the DNS record and the certificate:

   ```
   npm ci && npm run build
   cd tools/deploy && npm ci --ignore-scripts
   npx wrangler login
   npm run deploy
   ```

3. Cloudflare: turn on "Always Use HTTPS". Keep Rocket Loader and injected Web Analytics off for this host: the page's
   Content-Security-Policy refuses their scripts.
4. Cloudflare: create an account API token with the Workers role **Editor** and, for the zone, **Workers Routes Write**.
5. GitHub: Settings -> Environments -> `production`, deployment branches: `main` only. Add the secret
   `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID` (`npx wrangler whoami` shows it).

`npm run preview` in `tools/deploy` serves the build as production does, headers included. `npx wrangler rollback` there
goes back one deployment.

If local `npm` fails TLS behind a VPN or proxy, set `NODE_EXTRA_CA_CERTS` to its CA bundle.
CI does the authoritative install.

## Data policy and licence

Python is for offline generators in `tools/` only. Fixtures: synthetic or public figures only.

The source code is MIT-licensed (`LICENSE`). The data keeps the terms of its sources
(`THIRD_PARTY_NOTICES.md`, `data/PROVENANCE.md`). `data/chars-names.json` is CC BY-NC-SA 4.0
(attribution, non-commercial, share-alike), so the app may not be used commercially while it ships that file.
