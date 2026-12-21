# Real-browser check of the built site

Everything in the test suite runs in jsdom, which has no layout, no CSS, no fonts and no focus rendering. `check.mjs` opens the built site
in a real Chromium and checks what jsdom cannot. It is **not part of the build**: it needs two npm packages that are not dependencies of
the repository (a headless Chromium is bundled inside `@sparticuz/chromium`, so nothing is downloaded from outside the npm registry).

```
mkdir /tmp/browser-check && cd /tmp/browser-check
cp /path/to/repo/docs/handoff-A/browser-check/* .            # the .mjs files belong together; package.json and the lockfile pin the two packages
npm ci --ignore-scripts                                      # locked, and none of the 26 packages runs an install script
node check.mjs --dist /path/to/repo/dist --out ./out        # exit code 1 when a FAIL is recorded
```

**The browser.** `launch.mjs` starts it. With `CHROME_PATH` set to a Chrome or Chromium binary of your own it uses that one (macOS:
`CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`; `CHROME_HEADLESS=shell` only for a chrome-headless-shell binary).
Without it the Chromium inside `@sparticuz/chromium` is used; that is a **Linux binary** (CI, sandboxes), and on another system `launch.mjs` stops
with a message that says so. Tested here: both ways with the same Linux binary; not tested: Chrome on macOS in its own headless mode.

What it checks, for every route on a phone (390 px) and a desktop (1280 px) viewport, in the light and the dark scheme (the Chinese interface
too, for the pages that carry Dev A's UI), and for every route at 900 px (tablet, light scheme only):

| Check                 | Level | Meaning                                                                                                      |
| --------------------- | ----- | ------------------------------------------------------------------------------------------------------------ |
| console and requests  | FAIL  | an error or warning in the console, an uncaught exception, a failed request, an HTTP status of 400 or more   |
| sideways scrolling    | FAIL  | the page is wider than the viewport; names the widest elements (tables inside `.scroll` are allowed)         |
| card layout           | FAIL  | an element sticks out of its card, or two cards overlap (the page can fit the window and still be broken)    |
| text contrast         | FAIL  | text below WCAG AA (4.5:1, large text 3:1), computed from the real colours; gradients and images are skipped |
| keyboard focus        | FAIL  | a focusable element on the chart page shows no ring (date and time fields are skipped: the browser draws it) |
| tap targets           | WARN  | interactive elements smaller than 24 x 24 px (WCAG 2.2, 2.5.8)                                               |
| table needs scrolling | WARN  | a `.scroll` table is wider than a phone                                                                      |

The luck card with a year's months open is audited as its own state (`chart:months`: everything else on the page is removed, so the card is checked alone). A failing contrast lists how many elements fail at each ratio: one colour token usually explains most of them.

Then real flows on the desktop viewport: the default chart; the lunar input; the pillar finder (opens on the current chart and lists its dates); the lazy city chunk fetched on first search and a city chosen;
a share link made with the birth data and opened in a fresh browser; the compare tabs; typing a date into a parent's form while the result
table appears (the field must keep focus); the months of the first year of the first luck period on a phone (twelve rows, no sideways scrolling); language and theme.

Limits: one engine (Chromium), no Safari or Firefox, no screen reader, no real touch device. Screenshots are written to the output
directory; look at them. The first run found the problems of Round 5 (the name page scrolled sideways, element colours below AA); the layout audit of Round 16 found the date finder and the name page at 900 to 1280 px (A-R14).

**The width sweep** runs after the flows (`--no-sweep` leaves it out, `--sweep-only` runs nothing else; about 65 seconds): one page for each of 16 routes, tabs and states (a chart whose verdict flips, one with a borderline strength, one with an unknown hour, one with moved strength bands, a capped name), in English and Chinese, is resized through 320, 360, 390, 420, 480, 560, 640, 768, 900, 1100 and 1440 px, and at each width the page must not scroll sideways, no card's contents may stick out of the card, no two cards may overlap, no boxed text may wrap in pieces (an inline element with a border or a background on several lines) and no capsule (a radius of half the height or more) may hold several lines. A state that does not show its element is a FAIL: a sweep of a page that shows nothing would pass for the wrong reason (content in a horizontal scroller, such as the navigation or a table in `.scroll`, may be wider). The three fixed viewports above are not enough: layouts break between them.

A CI step is delivered as a hot patch (`docs/next-A.md`, A-P4); until the integrator applies it, run the scripts by hand.

## explore.mjs: the birth form, by hand-made scenarios

`explore.mjs` is a second script for the same temporary directory (with `launch.mjs`) (it needs `--dist` and `--repo`, because it takes `lunar-typescript` from the repository as its oracle):
`node explore.mjs --dist <repo>/dist --repo <repo>`. It prints `ok` or `FAIL` for each of 29 checks (edge dates, the lunar year field, custom places, daylight saving,
luck, an unknown hour, a share link round trip, 60 random births and 40 random partner dates against the oracle) and exits with 1 on a failure. Run it after a change to the form, the
calendar or the share link.

## The clock

The luck card marks what is in force today, so `check.mjs` gives every page a fixed clock (`DEFAULT_NOW`, 2026-12-14 12:00 UTC, a fortnight after the default birth). A flow that
needs another day passes it as the fourth argument of `newPage` (the "luck now" flow uses 2030-05-10). `explore.mjs` does not depend on the clock.

**The page's Content-Security-Policy.** The built page blocks inline `<style>` and `<script>` (`vite.config.ts`). A check must not add them with `page.addStyleTag` or `page.addScriptTag`: use `page.evaluate` (a constructable stylesheet for CSS), or the policy would hide a real problem.
