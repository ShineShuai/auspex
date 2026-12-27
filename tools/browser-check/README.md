# Real-browser check of the built site

Everything in the test suite runs in jsdom, which has no layout, no CSS, no fonts and no focus rendering. `check.mjs` opens the built site
in a real Chromium and checks what jsdom cannot. It is **not part of the build**: it needs three npm packages that are not dependencies of
the repository (a headless Chromium is bundled inside `@sparticuz/chromium`, so nothing is downloaded from outside the npm registry).

```
mkdir /tmp/browser-check && cd /tmp/browser-check
cp /path/to/repo/tools/browser-check/* .            # the .mjs files belong together; package.json and the lockfile pin the three packages
npm ci --ignore-scripts                                      # locked, and none of the 27 packages runs an install script
node check.mjs --dist /path/to/repo/dist --out ./out        # exit code 1 when a FAIL is recorded
```

**The browser.** `launch.mjs` starts it. With `CHROME_PATH` set to a Chrome or Chromium binary of your own it uses that one (macOS:
`CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`; `CHROME_HEADLESS=shell` only for a chrome-headless-shell binary).
Without it the Chromium inside `@sparticuz/chromium` is used; that is a **Linux binary** (CI, sandboxes), and on another system `launch.mjs` stops
with a message that says so. Tested here: both ways with the same Linux binary; not tested: Chrome on macOS in its own headless mode.

What it checks, for every route on a phone (390 px) and a desktop (1280 px) viewport, in the light and the dark scheme (the Chinese interface
too, for the pages that have a Chinese UI), and for every route at 900 px (tablet, light scheme only):

| Check                 | Level | Meaning                                                                                                      |
| --------------------- | ----- | ------------------------------------------------------------------------------------------------------------ |
| console and requests  | FAIL  | an error or warning in the console, an uncaught exception, a failed request, an HTTP status of 400 or more   |
| sideways scrolling    | FAIL  | the page is wider than the viewport; names the widest elements (tables inside `.scroll` are allowed)         |
| card layout           | FAIL  | an element sticks out of its card, or two cards overlap (the page can fit the window and still be broken)    |
| text contrast         | FAIL  | text below WCAG AA (4.5:1, large text 3:1), computed from the real colours; gradients and images are skipped |
| keyboard focus        | FAIL  | a focusable element on the chart page shows no ring (date and time fields are skipped: the browser draws it) |
| tap targets           | WARN  | controls under 24 x 24 px (WCAG 2.2, 2.5.8); under 44 x 44 px on the phone (touch)                           |
| table needs scrolling | WARN  | a `.scroll` table is wider than a phone                                                                      |
| accessibility rules   | FAIL  | an axe-core violation (WCAG 2.2 A and AA, best practice) on any route, compare tab or the settings dialog    |

The accessibility rules run on a desktop in English and on a phone in Chinese in the dark scheme. axe cannot see inside a closed `<details>`, and a person still has to judge the reading order and the wording.

The luck card with a year's months open is audited as its own state (`chart:months`: everything else on the page is removed, so the card is checked alone). A failing contrast lists how many elements fail at each ratio: one colour token usually explains most of them.

Then real flows on the desktop viewport: the default chart; the lunar input; the pillar finder (opens on the current chart and lists its dates); the lazy city chunk fetched on first search and a city chosen;
a share link made with the birth data and opened in a fresh browser; the compare tabs; typing a date into a parent's form while the result
table appears (the field must keep focus); the months of the first year of the first luck period on a phone (twelve rows, no sideways scrolling); language and theme.

Limits: one engine (Chromium), no Safari or Firefox, no screen reader, no real touch device. Screenshots are written to the output
directory; look at them. Its first runs found sideways scrolling on the name page, element colours below AA, and layout breaks of the date finder and the name page at 900 to 1280 px.

**The width sweep** runs after the flows (`--no-sweep` leaves it out, `--sweep-only` runs nothing else; about 65 seconds): one page for each of 16 routes, tabs and states (a chart whose verdict flips, one with a borderline strength, one with an unknown hour, one with moved strength bands, a capped name), in English and Chinese, is resized through 320, 360, 390, 420, 480, 560, 640, 768, 900, 1100 and 1440 px, and at each width the page must not scroll sideways, no card's contents may stick out of the card, no two cards may overlap, no boxed text may wrap in pieces (an inline element with a border or a background on several lines) and no capsule (a radius of half the height or more) may hold several lines. A state that does not show its element is a FAIL: a sweep of a page that shows nothing would pass for the wrong reason (content in a horizontal scroller, such as the navigation or a table in `.scroll`, may be wider). The three fixed viewports above are not enough: layouts break between them.

CI runs both scripts on Node 24 (`.github/workflows/ci.yml`).

## explore.mjs: the birth form, by hand-made scenarios

`explore.mjs` is a second script for the same temporary directory (with `launch.mjs`) (it needs `--dist` and `--repo`, because it takes `lunar-typescript` from the repository as its oracle):
`node explore.mjs --dist <repo>/dist --repo <repo>`. It prints `ok` or `FAIL` for each of 29 checks (edge dates, the lunar year field, custom places, daylight saving,
luck, an unknown hour, a share link round trip, 60 random births and 40 random partner dates against the oracle) and exits with 1 on a failure. Run it after a change to the form, the
calendar or the share link.

## The service worker in the checks

The site registers a service worker that saves every file at the first visit. The pages of `check.mjs`, `explore.mjs` and
`monkey.mjs` turn it off (the key `auspex.nosw` in the storage of the page), because it would fetch every file at once and
the flows that look at what is fetched when would no longer see it. Two flows are about it: `offline lazy` (no worker: a page
whose files are not here says so, with a Retry that works when the network is back) and `offline worker` (the worker saves
the build, then a reload, the name page with its data and suggestions, and the city search work with the network off).

## monkey.mjs: random input

`monkey.mjs` is a third script for the same directory. It opens every page and, step after step, feeds a control with awkward
input (nothing, `-`, `.`, huge numbers, text for a number, emoji, impossible dates and times) or clicks a button, and it fails
when the page breaks: an uncaught error or a console error, a part of the page that an error boundary replaced by its error
card, the banner for an error that nothing caught, or a page without content. The run is seeded and repeatable:

`node monkey.mjs --dist <repo>/dist --seed 7 --steps 200 --lang en`

A failure prints the page, the step and the last six actions, and `.github/workflows/monkey.yml` runs it every night
(seed 1 and the seed of the day, in English and Chinese). It has found nothing in about 1,700 actions so far; it is there for
the change that breaks something. It never deletes, imports, exports or encrypts: those buttons are skipped.

## The clock

The luck card marks what is in force today, so `check.mjs` gives every page a fixed clock (`DEFAULT_NOW`, 2026-12-14 12:00 UTC, a fortnight after the default birth). A flow that
needs another day passes it as the fourth argument of `newPage` (the "luck now" flow uses 2030-05-10). `explore.mjs` does not depend on the clock.

**The page's Content-Security-Policy.** The built page blocks inline `<style>` and `<script>` (`vite.config.ts`). A check must not add them with `page.addStyleTag` or `page.addScriptTag`: use `page.evaluate` (a constructable stylesheet for CSS), or the policy would hide a real problem.
