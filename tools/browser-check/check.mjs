// Real-browser check of the built site. Not part of the build: needs two npm packages that are NOT
// dependencies of the repository, installed next to a copy of this file (see README.md in this directory).
//   node check.mjs --dist /path/to/dist --out /path/to/output
// Checks, per route x {phone, desktop, tablet} x {light, dark}: console errors, failed requests, horizontal overflow,
// cards that overlap or whose contents stick out,
// text contrast (WCAG AA 4.5, large text 3), tap targets (24 px; 44 px under a coarse pointer), keyboard focus
// indicators; then real flows:
// lunar input, lazy city search, parents' form focus, luck tab, share link round trip, language, theme.
// Exit code 1 when a FAIL was recorded.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';
import { launch } from './launch.mjs';

const { values: args } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    out: { type: 'string', default: 'browser-check-out' },
    'no-sweep': { type: 'boolean', default: false }, // skip the width sweep (about 4 minutes less)
    'sweep-only': { type: 'boolean', default: false }, // run only the width sweep
  },
});
const DIST = path.resolve(args.dist);
const OUT = path.resolve(args.out);
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
const requests = [];
const server = http
  .createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(DIST, p);
    requests.push(p);
    if (!f.startsWith(DIST) || !fs.existsSync(f)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  })
  .listen(0);
const BASE = `http://localhost:${server.address().port}/`;

const results = [];
const note = (level, area, msg) => {
  results.push({ level, area, msg });
  if (level !== 'ok') console.log(`${level.padEnd(4)} ${area}: ${msg}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await launch();

const VIEWPORTS = {
  phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { width: 1280, height: 900, deviceScaleFactor: 1 },
  // two-column pages break between a phone and a desktop: the layout check needs a width in between
  tablet: { width: 900, height: 900, deviceScaleFactor: 1 },
};
const ROUTES = ['chart', 'name', 'compare', 'rules', 'learn'];

// The pages read the clock (the luck card marks what is in force today), so every page gets a fixed one:
// 2026-12-14 12:00 UTC, a fortnight after the default birth, unless a flow asks for another moment.
const DEFAULT_NOW = Date.UTC(2026, 11, 14, 12);

async function newPage(
  vp,
  scheme = 'light',
  language = 'en',
  now = DEFAULT_NOW,
  { serviceWorker = false } = {},
) {
  // a context per page: each is its own visitor, with its own storage
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.once('close', () => context.close().catch(() => {}));
  await page.evaluateOnNewDocument((fixed) => {
    const RealDate = Date;
    class FixedDate extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed);
        else super(...args);
      }
      static now() {
        return fixed;
      }
    }
    globalThis.Date = FixedDate;
  }, now);
  await page.evaluateOnNewDocument(
    (l, worker) => {
      if (location.protocol !== 'http:') return; // not on about:blank
      localStorage.clear(); // every load is a first visit: saved profiles must not leak between flows
      localStorage.setItem('auspex.lang', l);
      // The service worker saves every file at the first visit, which the flows that count requests must not see: it is
      // off (this key) unless the flow is about it.
      if (!worker) localStorage.setItem('auspex.nosw', '1');
    },
    language,
    serviceWorker,
  );
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await page.setViewport(typeof vp === 'string' ? VIEWPORTS[vp] : vp);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  page.problems = problems;
  return page;
}

// ---- in-page audits ---------------------------------------------------------------------------------
const AUDIT = () => {
  const out = { overflow: [], contrast: [], targets: [], unknownBg: 0 };
  const sel = (e) => {
    let s = e.tagName.toLowerCase();
    if (e.id) s += `#${e.id}`;
    const c = e.getAttribute('class');
    if (c) s += `.${c.trim().split(/\s+/).join('.')}`;
    return s;
  };
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) {
    out.overflowPx = document.documentElement.scrollWidth - vw;
    for (const e of document.querySelectorAll('body *')) {
      const b = e.getBoundingClientRect();
      if (b.width > 0 && b.right > vw + 1 && !e.closest('.scroll'))
        out.overflow.push(`${sel(e)} right=${Math.round(b.right)}`);
    }
    out.overflow = out.overflow.slice(0, 6);
  }
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  const rgba = (css) => {
    if (cache.has(css)) return cache.get(css);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const a = d[3] / 255;
    const v = a === 0 ? [0, 0, 0, 0] : [d[0] / a, d[1] / a, d[2] / a, a]; // un-premultiply
    cache.set(css, v);
    return v;
  };
  const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  const lum = ([r, g, b]) => {
    const f = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const background = (el) => {
    const chain = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null; // gradient or image: cannot be judged here
      const c = rgba(cs.backgroundColor);
      chain.push(c);
      if (c[3] >= 0.999) break;
    }
    let acc =
      chain.length && chain[chain.length - 1][3] >= 0.999 ? chain.pop() : [255, 255, 255, 1];
    while (chain.length) acc = over(chain.pop(), acc);
    return acc;
  };
  const visible = (e) => {
    const cs = getComputedStyle(e);
    const b = e.getBoundingClientRect();
    return (
      cs.visibility !== 'hidden' &&
      cs.display !== 'none' &&
      b.width > 0 &&
      b.height > 0 &&
      b.width > 1 &&
      b.height > 1
    );
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || el.closest(':disabled, .sr-only')) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    if (!own) continue;
    const cs = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const fgCss = svg ? cs.fill : cs.color;
    if (!fgCss || fgCss === 'none') continue;
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    const bg = background(el);
    if (!bg) {
      out.unknownBg++;
      continue;
    }
    const f = rgba(fgCss);
    const fg = over([f[0], f[1], f[2], f[3] * opacity], bg);
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const px = Number.parseFloat(cs.fontSize);
    const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) {
      out.contrast.push({
        el: sel(el),
        text: el.textContent.trim().slice(0, 28),
        ratio: Math.round(ratio * 100) / 100,
        px,
      });
    }
  }
  // 44 px where the main pointer is coarse (the phone viewport has touch emulation), 24 px (WCAG 2.5.8) otherwise
  const minTap = matchMedia('(pointer: coarse)').matches ? 44 : 24;
  out.minTap = minTap;
  for (const el of document.querySelectorAll(
    'a, button, input:not([type=hidden]), select, textarea, summary',
  )) {
    if (!visible(el) || el.disabled) continue;
    const target = el.matches('input[type=checkbox], input[type=radio]')
      ? (el.closest('label') ?? el)
      : el;
    if (el.matches('a') && el.closest('p, li')) continue; // a link in a sentence keeps the size of the text
    const b = target.getBoundingClientRect();
    if (b.width < minTap || b.height < minTap)
      out.targets.push(`${sel(el)} ${Math.round(b.width)}x${Math.round(b.height)}`);
  }
  out.targets = [...new Set(out.targets)].slice(0, 8);
  out.scrolling = [...document.querySelectorAll('.scroll')]
    .filter((e) => e.scrollWidth > e.clientWidth + 1)
    .map((e) => `${sel(e)} needs ${e.scrollWidth}px in ${e.clientWidth}px`)
    .slice(0, 4);
  return out;
};

// Layout that a page-wide overflow check misses: the page can fit the window while a card's contents stick out
// of the card, or two cards overlap. Found on the name page at 900-1280 px and in the date finder at 1100+ px.
// `pagePx` is the sideways scrolling of the page itself (the width sweep reports it at every width).
const LAYOUT = () => {
  const root = document.documentElement;
  const sel = (e) =>
    `${e.tagName.toLowerCase()}${e.className ? `.${String(e.className).split(' ')[0]}` : ''}`;
  // a horizontal scroller (the nav, a table in `.scroll`) may hold wider content: it scrolls, the page does not
  const inScroller = (e) => {
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
      const ox = getComputedStyle(n).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth) return true;
    }
    return false;
  };
  const out = { pagePx: Math.max(0, root.scrollWidth - root.clientWidth), who: '', layout: [] };
  if (out.pagePx > 0) {
    let worst = 0;
    for (const e of document.body.querySelectorAll('*')) {
      if (inScroller(e)) continue;
      const over = e.getBoundingClientRect().right - root.clientWidth;
      if (over > worst) {
        worst = over;
        out.who = `${sel(e)} ${Math.round(e.getBoundingClientRect().width)}px wide (${(e.closest('label, a, button')?.textContent ?? '').trim().slice(0, 40)})`;
      }
    }
  }
  const cards = [...document.querySelectorAll('.card')];
  const title = (c) => (c.querySelector('h2, h3')?.textContent ?? '?').trim().slice(0, 24);
  for (const c of cards) {
    const cr = c.getBoundingClientRect();
    let worst = 0;
    let who = '';
    for (const e of c.querySelectorAll('*')) {
      if (inScroller(e)) continue;
      const er = e.getBoundingClientRect();
      if (er.width > 0 && er.right - cr.right > worst) {
        worst = er.right - cr.right;
        who = sel(e);
      }
    }
    if (worst > 1)
      out.layout.push(`"${title(c)}": ${who} sticks out of its card by ${Math.round(worst)}px`);
  }
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const [a, b] = [cards[i], cards[j]];
      if (a.contains(b) || b.contains(a)) continue;
      const [ra, rb] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 2 && h > 2)
        out.layout.push(
          `cards overlap: "${title(a)}" and "${title(b)}" (${Math.round(w)} x ${Math.round(h)}px)`,
        );
    }
  }
  // Boxed text that wraps. An inline box with a border or a background that wraps is drawn in pieces, one per line;
  // a box whose radius is at least half its height and that holds several lines is a capsule with half circles.
  // Both are what a sentence in a `.badge` looked like before they became a `.note`.
  const lines = new Set();
  for (const e of document.body.querySelectorAll('*')) {
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'SVG', 'svg'].includes(e.tagName)) continue;
    if (!(e.textContent ?? '').trim()) continue;
    const cs = getComputedStyle(e);
    const bordered = ['Top', 'Right', 'Bottom', 'Left'].some(
      (side) =>
        Number.parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none',
    );
    const filled =
      cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    if (!bordered && !filled) continue;
    const text = (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (cs.display === 'inline' && e.getClientRects().length > 1)
      lines.add(
        `boxed text wraps in pieces (${e.getClientRects().length} lines): ${sel(e)} "${text}"`,
      );
    const h = e.getBoundingClientRect().height;
    const radius = Number.parseFloat(cs.borderTopLeftRadius) || 0;
    const lineHeight = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.2;
    // the lines of text, not the height of the box: a control may be taller than its text (min-height 44 px)
    const range = document.createRange();
    range.selectNodeContents(e);
    let textLines = 0;
    let lineTop = Number.NEGATIVE_INFINITY;
    for (const top of [...range.getClientRects()]
      .filter((r) => r.width > 0)
      .map((r) => r.top)
      .sort((x, y) => x - y)) {
      if (top - lineTop > lineHeight * 0.6) {
        textLines += 1;
        lineTop = top;
      }
    }
    if (cs.display !== 'inline' && radius >= h / 2 - 0.5 && textLines > 1)
      lines.add(`a capsule holds ${textLines} lines: ${sel(e)} "${text}"`);
  }
  out.layout.push(...lines);
  return out;
};

const FOCUS = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const outline = cs.outlineStyle !== 'none' && Number.parseFloat(cs.outlineWidth) > 0;
  const shadow = cs.boxShadow !== 'none';
  const b = el.getBoundingClientRect();
  return {
    tag: `${el.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''}`,
    text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24),
    visibleRing: outline || shadow,
    onScreen: b.width > 0 && b.height > 0,
  };
};

// biome-ignore lint/performance/useDomNodeTextContent: the rendered text (innerText) is what a user sees
const text = (page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, ''));
const click = (page, selector, contains) =>
  page.evaluate(
    (s, c) => {
      const el = [...document.querySelectorAll(s)].find(
        (e) => !c || (e.textContent ?? '').includes(c),
      );
      if (!el) return false;
      el.click();
      return true;
    },
    selector,
    contains,
  );
const setValue = (page, selector, value, nth = 0) =>
  page.evaluate(
    (s, v, n) => {
      const el = document.querySelectorAll(s)[n];
      if (!el) return false;
      el.value = v;
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      return true;
    },
    selector,
    value,
    nth,
  );
const selectByLabel = (page, label, value) =>
  page.evaluate(
    (l, v) => {
      const el = [...document.querySelectorAll('label')]
        .find((x) => (x.textContent ?? '').trim().startsWith(l))
        ?.querySelector('select');
      if (!el) return false;
      el.value = v;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    label,
    value,
  );
async function enterState(page, state) {
  if (state === 'flip' || state === 'borderline') {
    // a chart whose verdict flips under other settings (the spread card), or whose strength is borderline
    const date = state === 'flip' ? '1980-03-12' : '1990-02-20';
    await page.evaluate((d) => {
      const el = [...document.querySelectorAll('input')].find((x) =>
        /^\d{4}-\d{2}-\d{2}$/.test(x.value),
      );
      if (!el) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, d);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, date);
    await sleep(400);
    return;
  }
  if (state === 'unknownhour') {
    // a man, birth hour unknown: the luck card says that the start is approximate
    await page.evaluate(() => {
      const sel = [...document.querySelectorAll('select')].find(
        (x) =>
          [...x.options].some((o) => o.value === 'f') &&
          [...x.options].some((o) => o.value === 'm'),
      );
      if (sel) {
        sel.value = 'm';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const box = [...document.querySelectorAll('label')]
        .filter((l) => /unknown|未知/i.test(l.textContent ?? ''))
        .map((l) => l.querySelector('input[type=checkbox]'))
        .find(Boolean);
      if (box && !box.checked) box.click();
    });
    await sleep(400);
    return;
  }
  if (state === 'bands') {
    // the user moves an edge of the strength bands: the reset button appears and the legend follows
    await page.evaluate(() => {
      const label = [...document.querySelectorAll('label.param')].find((l) =>
        /Weak up to|偏弱：得分不超过/.test(l.textContent ?? ''),
      );
      const slider = label?.querySelector('input[type=range]');
      if (!slider) return;
      slider.value = '46';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(400);
    return;
  }
  if (state === 'capped') {
    // an avoid-list character in the name: the total is capped
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('label')]
        .find((l) => /avoid|避/i.test(l.textContent ?? ''))
        ?.querySelector('input');
      if (!el) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '沐');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      // the avoid-list is only reported unless the total is told to be capped
      const veto = [...document.querySelectorAll('select')].find((x) =>
        [...x.options].some((o) => o.value === 'cap'),
      );
      if (veto) {
        veto.value = 'cap';
        veto.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await sleep(400);
    return;
  }
  if (state === 'months') {
    // chart page, a man (luck needs a direction): open the first period's annual list and the first year's
    // months, then keep only the luck card so that the audit looks at the new markup alone
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('select')].find(
        (x) =>
          [...x.options].some((o) => o.value === 'f') &&
          [...x.options].some((o) => o.value === 'm'),
      );
      if (el) {
        el.value = 'm';
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await sleep(300);
    await page.evaluate(() => document.querySelector('ol.luck details > summary')?.click());
    await page.evaluate(() => document.querySelector('ul.annual details > summary')?.click());
    await sleep(250);
    await page.evaluate(() => {
      let n = document.querySelector('ol.luck')?.closest('section');
      while (n && n !== document.body) {
        const parent = n.parentElement;
        if (!parent) break;
        for (const c of [...parent.children]) if (c !== n) c.remove();
        n = parent;
      }
    });
    return;
  }
  if (
    state === 'luck' ||
    state === 'family' ||
    state === 'partner' ||
    state === 'hours' ||
    state === 'tiaohou'
  ) {
    await page.evaluate(
      (i) => document.querySelectorAll('.tabs button')[i]?.click(),
      { luck: 1, family: 2, partner: 3, hours: 4, tiaohou: 5 }[state],
    );
    if (state === 'partner') {
      await page.evaluate(() => [...document.querySelectorAll('.card > button')][0]?.click());
      await setValue(page, 'fieldset.partner-person input[type=date]', '1990-06-15');
    }
    if (state === 'family') {
      await page.evaluate(() => [...document.querySelectorAll('.card > button')][0]?.click());
      await setValue(page, 'fieldset.family-person input[type=date]', '1988-03-04');
      await page.evaluate(() => [...document.querySelectorAll('.card > button')][0]?.click());
      await setValue(page, 'fieldset.family-person input[type=date]', '1990-09-20', 1);
    }
    await sleep(250);
  }
}

/** Go to a route; for a compare tab a man is set on the chart page first (the luck pillars need a direction). */
async function openRoute(page, route, state) {
  if (route === 'compare' && state) {
    // a man (the luck pillars need a direction), set on the chart page; the state survives the route change
    await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('select')].find(
        (x) =>
          [...x.options].some((o) => o.value === 'f') &&
          [...x.options].some((o) => o.value === 'm'),
      );
      if (el) {
        el.value = 'm';
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      location.hash = '#/compare';
    });
  } else {
    await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
  }
}

async function audit(vp, scheme, route, state = '', language = 'en') {
  const page = await newPage(vp, scheme, language);
  const tag = `${vp}/${scheme}${language === 'en' ? '' : `/${language}`}/${route}${state ? `:${state}` : ''}`;
  await openRoute(page, route, state);
  await sleep(250);
  await enterState(page, state);
  await page.screenshot({
    path: path.join(
      OUT,
      `${vp}-${scheme}${language === 'en' ? '' : `-${language}`}-${route}${state ? `-${state}` : ''}.png`,
    ),
    fullPage: true,
  });
  const r = await page.evaluate(AUDIT);
  for (const p of page.problems) note('FAIL', tag, p);
  if (r.overflowPx)
    note(
      'FAIL',
      tag,
      `page scrolls sideways by ${r.overflowPx}px; widest: ${r.overflow.join(', ')}`,
    );
  for (const m of (await page.evaluate(LAYOUT)).layout) note('FAIL', tag, m);
  if (r.contrast.length) {
    const worst = r.contrast
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 5)
      .map((c) => `${c.el} "${c.text}" ${c.ratio}:1 (${c.px}px)`);
    // how many elements fail at each ratio: one colour token usually explains most of them
    const byRatio = new Map();
    for (const c of r.contrast) byRatio.set(c.ratio, (byRatio.get(c.ratio) ?? 0) + 1);
    const hist = [...byRatio].map(([ratio, n]) => `${ratio}:1 x${n}`).join(', ');
    note(
      'FAIL',
      tag,
      `${r.contrast.length} text elements below WCAG AA contrast (${hist}); worst: ${worst.join('; ')}`,
    );
  }
  if (r.targets.length)
    note('WARN', tag, `tap targets under ${r.minTap}px: ${r.targets.join(', ')}`);
  if (r.scrolling.length && vp === 'phone')
    note('WARN', tag, `a table needs sideways scrolling on a phone: ${r.scrolling.join('; ')}`);
  if (route === 'chart' && scheme === 'light') {
    const rings = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(FOCUS);
      // date and time fields: the browser draws the ring (checked by eye in Chromium 158), computed styles lie
      if (
        f?.onScreen &&
        !f.visibleRing &&
        !/\[(date|time|datetime-local|month|week)\]/.test(f.tag)
      ) {
        rings.push(`${f.tag} "${f.text}"`);
      }
    }
    if (rings.length)
      note(
        'FAIL',
        tag,
        `no visible keyboard focus on: ${[...new Set(rings)].slice(0, 6).join(', ')}`,
      );
  }
  await page.close();
  return r;
}

// ---- width sweep -----------------------------------------------------------------------------------------
// The three widths above are not enough: a layout breaks between two of them (the compare page at 420-620 px in
// English, the name page at 900-1280 px). One page per route and language is resized through the widths; at each
// one the page must not scroll sideways, no card's contents may stick out of the card, and no two cards overlap.
const SWEEP_WIDTHS = [320, 360, 390, 420, 480, 560, 640, 768, 900, 1100, 1440, 1920];
// what each state must put on the page; a state that shows nothing would pass the sweep for the wrong reason
const SWEEP_EXPECT = {
  flip: '.spread .note',
  borderline: '.gauge + .note',
  unknownhour: '.note',
  capped: 'p.note.warn',
  bands: '.param-reset',
  tiaohou: '.tiaohou-scale',
};
const SWEEP_PAGES = [
  ['chart', ''],
  ['chart', 'months'],
  ['chart', 'flip'],
  ['chart', 'borderline'],
  ['chart', 'unknownhour'],
  ['chart', 'bands'],
  ['name', ''],
  ['name', 'capped'],
  ['compare', ''],
  ['compare', 'luck'],
  ['compare', 'family'],
  ['compare', 'partner'],
  ['compare', 'hours'],
  ['compare', 'tiaohou'],
  ['rules', ''],
  ['learn', ''],
];

async function runSweep() {
  for (const language of ['en', 'zh']) {
    for (const [route, state] of SWEEP_PAGES) {
      const page = await newPage(
        { width: 1440, height: 900, deviceScaleFactor: 1, hasTouch: true },
        'light',
        language,
      );
      await openRoute(page, route, state);
      // a phone has overlay scrollbars; headless Chromium would take 12-15 px of the width for a classic one
      // not addStyleTag: that adds an inline <style>, which the page's Content-Security-Policy blocks
      await page.evaluate(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('html { scrollbar-width: none; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      });
      await sleep(250);
      await enterState(page, state);
      const expected = SWEEP_EXPECT[state];
      if (expected && !(await page.$(expected)))
        note('FAIL', `sweep ${language}/${route}:${state}`, `the state does not show ${expected}`);
      for (const width of SWEEP_WIDTHS) {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1, hasTouch: true });
        await sleep(120);
        const tag = `sweep ${width}px/${language}/${route}${state ? `:${state}` : ''}`;
        const r = await page.evaluate(LAYOUT);
        if (r.pagePx > 0)
          note('FAIL', tag, `page scrolls sideways by ${r.pagePx}px; widest: ${r.who}`);
        for (const m of r.layout) note('FAIL', tag, m);
      }
      for (const p of page.problems) note('FAIL', `sweep ${language}/${route}`, p);
      await page.close();
    }
  }
}

if (args['sweep-only']) {
  await runSweep();
  await finish();
}
for (const route of ['chart', 'compare']) await audit('phone', 'light', route, '', 'zh');
await audit('phone', 'light', 'chart', 'months', 'zh');
await audit('phone', 'light', 'chart', 'bands', 'zh');
for (const state of ['luck', 'family', 'partner', 'hours', 'tiaohou'])
  await audit('phone', 'light', 'compare', state, 'zh');
for (const vp of Object.keys(VIEWPORTS)) {
  const full = vp !== 'tablet'; // the tablet width only needs the layout of every route, in the light scheme
  for (const scheme of full ? ['light', 'dark'] : ['light']) {
    for (const route of ROUTES) await audit(vp, scheme, route);
    if (!full) continue;
    for (const state of ['luck', 'family', 'partner', 'hours', 'tiaohou'])
      await audit(vp, scheme, 'compare', state);
    await audit(vp, scheme, 'chart', 'months');
    await audit(vp, scheme, 'chart', 'bands');
  }
}

// ---- flows (desktop) -----------------------------------------------------------------------------------
// innerText puts the stem and the branch of a pillar on two lines; compare without white space
const expect = (area, ok, msg) => note(ok ? 'ok' : 'FAIL', area, ok ? msg : `expected: ${msg}`);

{
  const page = await newPage('desktop');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  let t = await text(page);
  await sleep(300);
  t = await text(page);
  expect(
    'flow chart',
    t.includes('丙午') && t.includes('己亥'),
    'default chart shows the 2026-12-01 pillars 丙午 and 己亥',
  );

  // lunar input
  expect('flow lunar', await selectByLabel(page, 'Calendar', 'lunar'), 'calendar selector found');
  await sleep(150);
  t = await text(page);
  expect(
    'flow lunar',
    t.includes('=2026-12-01(Gregorian)'),
    'lunar mode shows the Gregorian date 2026-12-01',
  );
  expect('flow lunar', t.includes('丙午'), 'the chart is unchanged after switching the calendar');
  await selectByLabel(page, 'Calendar', 'solar');

  // pillar finder: opens on the current chart and lists the dates that give the same pillars
  await click(page, 'details.finder summary', '');
  await sleep(500);
  t = await text(page);
  expect(
    'flow finder',
    /2026-12-01\d\d:\d\dto2026-12-01\d\d:\d\d/.test(t),
    'the finder lists a range on 2026-12-01 for the default chart',
  );
  const ranges = await page.evaluate(() => document.querySelectorAll('.finder-results li').length);
  expect('flow finder', ranges >= 1, `the finder lists ${ranges} range(s)`);
  await click(page, 'details.finder summary', '');

  // lazy city search: the chunk must really be fetched
  const before = requests.filter((r) => /cities-/.test(r)).length;
  await page.focus('.city-search input');
  await page.type('.city-search input', 'frank', { delay: 20 });
  await page.waitForSelector('.city-results button', { timeout: 8000 }).catch(() => {});
  const found = await page.evaluate(
    () => document.querySelector('.city-results button')?.textContent ?? '',
  );
  expect(
    'flow cities',
    requests.filter((r) => /cities-/.test(r)).length > before,
    'the city chunk is fetched on first use',
  );
  expect(
    'flow cities',
    found.includes('Frankfurt'),
    `search "frank" lists Frankfurt (got "${found.slice(0, 40)}")`,
  );
  await click(page, '.city-results button', 'Frankfurt');
  await sleep(250);
  t = await text(page);
  expect(
    'flow cities',
    await page.evaluate(
      () =>
        document.querySelector('input[type=number]')?.value === '8.68' ||
        Number(document.querySelector('input[type=number]')?.value) > 8,
    ),
    'choosing Frankfurt sets its longitude',
  );
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });

  // share link round trip (rules and birth data)
  await selectByLabel(page, 'Gender', 'm');
  await click(page, 'input[type=radio]', '');
  await page.evaluate(() => [...document.querySelectorAll('input[type=radio]')][1]?.click());
  await sleep(500);
  const link = await page.evaluate(() => document.querySelector('input.link')?.value ?? '');
  expect(
    'flow share',
    /#\/chart\?s=/.test(link),
    `share link produced (${link.length} characters)`,
  );
  const page2 = await newPage('desktop');
  await page2.goto(link, { waitUntil: 'networkidle0' });
  await sleep(300);
  t = await text(page2);
  expect(
    'flow share',
    t.includes('丙午') && t.includes('己亥'),
    'opening the link in a fresh browser shows the same pillars',
  );
  expect(
    'flow share',
    (await page2.evaluate(() => document.querySelector('select option:checked')?.textContent)) !==
      undefined,
    'link opens without errors',
  );
  const noticeOf = (p) =>
    p.evaluate(() => document.querySelector('main p.note.warn[role="status"]')?.textContent ?? '');
  expect(
    'flow share',
    (await noticeOf(page2)) === '',
    "the app's own link shows no conventions notice",
  );
  await page2.close();
  // the same link with an older conventions version says so, and still opens the same chart
  const token = /[?&]s=([^&]+)/.exec(link)?.[1] ?? '';
  const older = JSON.parse(zlib.inflateRawSync(Buffer.from(token, 'base64url')).toString());
  older.conventions = 1;
  const oldLink = link.replace(
    token,
    zlib.deflateRawSync(Buffer.from(JSON.stringify(older))).toString('base64url'),
  );
  const page3 = await newPage('desktop');
  await page3.goto(oldLink, { waitUntil: 'networkidle0' });
  await sleep(2200);
  const shown = await noticeOf(page3);
  expect(
    'flow share',
    shown.includes('conventions v1') && (await text(page3)).includes('己亥'),
    'a link from other conventions shows the notice (and stays while nothing is edited) and the chart',
  );
  await page3.close();

  // compare: luck tab, family tab with real typing and focus
  await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
  await click(page, '.tabs button', 'Luck conventions');
  await sleep(150);
  t = await text(page);
  expect(
    'flow luck tab',
    t.includes('Daysand时辰') && t.includes('Minutes(') && t.includes('Exactfraction'),
    'three start methods listed (gender was set to male)',
  );
  await click(page, '.tabs button', 'Family');
  await click(page, 'button', 'Add the father');
  await sleep(150);
  await page.click('fieldset.family-person input[type=date]');
  await page.keyboard.type('03041988', { delay: 15 }); // US locale: mm dd yyyy
  await sleep(300);
  const focus = await page.evaluate(() => ({
    tag: document.activeElement?.tagName,
    type: document.activeElement?.type,
    inForm: !!document.activeElement?.closest('fieldset.family-person'),
  }));
  expect(
    'flow family',
    focus.tag === 'INPUT' && focus.type === 'date' && focus.inForm,
    `the date field keeps focus while the table appears (active: ${focus.tag}/${focus.type})`,
  );
  t = await text(page);
  expect(
    'flow family',
    t.includes('戊辰') && (await page.$('table.family-table')) !== null,
    'father born 1988-03-04: year 戊辰 and the table is shown',
  );
  await page.screenshot({ path: path.join(OUT, 'flow-family.png'), fullPage: true });

  // language and theme
  await click(page, 'header button', '中文');
  await sleep(150);
  t = await text(page);
  expect(
    'flow language',
    t.includes('家庭') || t.includes('命盘'),
    'switching to Chinese changes the interface',
  );
  await click(page, 'header button', 'English');
  await click(page, 'header button', 'Theme');
  const theme1 = await page.evaluate(() => document.documentElement.dataset.theme ?? 'auto');
  expect('flow theme', theme1 !== 'auto', `the theme button changes the theme (now ${theme1})`);

  for (const p of page.problems) note('FAIL', 'flows', p);
  await page.close();
}

// luck months on a phone: a man's luck card, the first period's annual list, the first year's months
{
  const page = await newPage('phone');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  await selectByLabel(page, 'Gender', 'm');
  await sleep(300);
  await click(page, 'ol.luck details > summary', '');
  await click(page, 'ul.annual details > summary', '');
  await sleep(200);
  const m = await page.evaluate(() => ({
    rows: document.querySelectorAll('ul.months > li').length,
    over: document.documentElement.scrollWidth - innerWidth,
    first: (document.querySelector('ul.months > li')?.textContent ?? '').replace(/\s+/g, ' '),
  }));
  expect(
    'flow luck months',
    m.rows === 12,
    `twelve months listed for the first year (got ${m.rows})`,
  );
  expect(
    'flow luck months',
    m.over <= 0,
    `the phone page does not scroll sideways (by ${m.over}px)`,
  );
  expect(
    'flow luck months',
    /^Start of Spring \(立春\) 2028-02-0\d \d\d:\d\d 甲寅/.test(m.first),
    `the first month of 2028 is 甲寅 from 立春 (got "${m.first.slice(0, 60)}")`,
  );
  const luckList = await page.$('ol.luck > li');
  await luckList?.screenshot({ path: path.join(OUT, 'flow-luck-months-phone.png') });
  for (const p of page.problems) note('FAIL', 'flow luck months', p);
  await page.close();
}

// the partner view on a phone: add a partner, enter a date, read the tables and the relations
{
  const page = await newPage('phone');
  await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.querySelectorAll('.tabs button')[3]?.click());
  await sleep(200);
  await page.evaluate(() => [...document.querySelectorAll('.card > button')][0]?.click());
  await setValue(page, 'fieldset.partner-person input[type=date]', '1990-06-15');
  await sleep(300);
  const m = await page.evaluate(() => ({
    rows: document.querySelectorAll('.partner-table tbody tr').length,
    relations: document.querySelectorAll('.partner-relations > li').length,
    firstYear: (document.querySelector('.partner-table tbody tr td')?.textContent ?? '').trim(),
    over: document.documentElement.scrollWidth - innerWidth,
    kept: document.activeElement?.tagName ?? '',
  }));
  expect(
    'flow partner',
    m.rows >= 10 && m.relations === 3 && m.firstYear === '丙午',
    `the tables and three relation lines appear (rows ${m.rows}, relations ${m.relations}, first cell ${m.firstYear})`,
  );
  expect('flow partner', m.over <= 0, `the phone page does not scroll sideways (by ${m.over}px)`);
  const card = await page.evaluateHandle(() =>
    document.querySelector('.partner-person')?.closest('section'),
  );
  await card.asElement()?.screenshot({ path: path.join(OUT, 'flow-partner-phone.png') });
  for (const p of page.problems) note('FAIL', 'flow partner', p);
  await page.close();
}

// the hours view on a phone: thirteen rows, the entered hour marked, no sideways scrolling
{
  const page = await newPage('phone');
  await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.querySelectorAll('.tabs button')[4]?.click());
  await sleep(300);
  const m = await page.evaluate(() => ({
    rows: document.querySelectorAll('.hours-table tbody tr').length,
    marked: [...document.querySelectorAll('.hours-table tr.current th')].map(
      (x) => x.textContent ?? '',
    ),
    over: document.documentElement.scrollWidth - innerWidth,
  }));
  expect('flow hours', m.rows === 13, `thirteen rows (got ${m.rows})`);
  expect(
    'flow hours',
    m.marked.length === 1 && m.marked[0].includes('午'),
    `the entered hour 午 is marked (got ${m.marked})`,
  );
  expect('flow hours', m.over <= 0, `the phone page does not scroll sideways (by ${m.over}px)`);
  const card = await page.evaluateHandle(() =>
    document.querySelector('.hours-table')?.closest('section'),
  );
  await card.asElement()?.screenshot({ path: path.join(OUT, 'flow-hours-phone.png') });
  for (const p of page.problems) note('FAIL', 'flow hours', p);
  await page.close();
}

// where the export card sits: from 676 px the input and the tools (modules, share, export) are the left column, one
// gap apart, and the results are the right column; below, the chart comes right after the input and the tools come
// last, so the settings do not bury it
for (const [name, vp, wide] of [
  ['desktop', 'desktop', true],
  ['tablet', 'tablet', true],
  ['676 px', { width: 676, height: 900, deviceScaleFactor: 1 }, true],
  ['675 px', { width: 675, height: 900, deviceScaleFactor: 1 }, false],
  ['phone', 'phone', false],
]) {
  const page = await newPage(vp, 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const m = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
    };
    const tools = [
      ...document.querySelectorAll('.layout > .stack.chart-area-tools > section.card'),
    ];
    const results = [
      ...document.querySelectorAll('.layout > .stack.chart-area-results > section.card'),
    ];
    return {
      input: box(document.querySelector('.layout > .stack.chart-area-input')),
      modules: box(tools[0]),
      share: box(tools.at(-2)),
      exportCard: box(tools.at(-1)),
      exportTitle: tools.at(-1)?.querySelector('h2')?.textContent ?? '',
      first: box(results[0]),
      last: box(results.at(-1)),
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const tag = `flow export place ${name}`;
  expect(
    tag,
    m.exportTitle === 'Export' && !!m.first && !!m.last,
    'the export card is the last tools card',
  );
  if (wide) {
    expect(
      tag,
      m.exportCard.right <= m.first.left,
      `the export card is left of the results (${Math.round(m.exportCard.right)} <= ${Math.round(m.first.left)})`,
    );
    expect(
      tag,
      Math.abs(m.exportCard.left - m.input.left) < 1,
      'it is in the column of the input panel',
    );
    expect(tag, m.exportCard.top >= m.share.bottom, 'it is under the share card');
    expect(
      tag,
      Math.abs(m.first.top - m.input.top) < 1 && Math.abs(m.modules.top - m.input.bottom - 12) < 1,
      'the results start next to the input panel, and the tools follow it by one gap (the slack is not between them)',
    );
  } else {
    expect(tag, m.input.top < m.first.top, 'the chart comes after the input panel');
    expect(
      tag,
      m.first.top < m.share.top,
      `the chart is above the share card (${Math.round(m.first.top)} < ${Math.round(m.share.top)})`,
    );
    expect(
      tag,
      m.exportCard.top >= m.last.bottom,
      'the export card is below the last result card',
    );
  }
  expect(tag, m.over <= 0, `the page does not scroll sideways (by ${m.over}px)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// the longitude field: what the user types stays on screen (a cleared field used to turn into 0 and the minus sign of
// a west longitude vanished), the chart follows, and a field left empty shows the last longitude again
{
  const page = await newPage('desktop', 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const labelled = (text, selector) =>
    page.evaluateHandle(
      (text, selector) =>
        [...document.querySelectorAll('label')]
          .find((l) => l.textContent.startsWith(text))
          ?.querySelector(selector),
      text,
      selector,
    );
  const lon = await labelled('Longitude', 'input');
  const text = () => lon.evaluate((e) => e.value);
  await lon.focus();
  await lon.evaluate((e) => e.select());
  await page.keyboard.press('Backspace');
  expect(
    'flow longitude',
    (await text()) === '',
    'a cleared field stays empty (it used to jump to 0)',
  );
  await page.keyboard.type('-122.4');
  expect(
    'flow longitude',
    (await text()) === '-122.4',
    `a west longitude can be typed (it shows "${await text()}")`,
  );
  const place = await labelled('Place', 'select');
  const state = await page.evaluate(
    (el) => ({ error: !!document.querySelector('.layout .card.error'), place: el.value }),
    place,
  );
  expect(
    'flow longitude',
    !state.error && state.place === 'custom',
    'the chart follows: no error card, the place is custom',
  );
  await lon.evaluate((e) => e.select());
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Tab');
  expect(
    'flow longitude',
    (await text()) === '-122.4',
    'a field left empty shows the last longitude again',
  );
  for (const p of page.problems) note('FAIL', 'flow longitude', p);
  await page.close();
}

// the skip link: it waits off screen, shows when it has the focus, and a keypress brings the results into view (on a
// phone they are below the input panel)
{
  const page = await newPage('phone', 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const where = () =>
    page.evaluate(() => {
      const r = document.querySelector('.skip-link').getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        w: innerWidth,
        h: innerHeight,
      };
    });
  let box = await where();
  expect('flow skip link', box.right < 0, 'the skip link waits off screen');
  await page.focus('.skip-link');
  box = await where();
  expect(
    'flow skip link',
    box.left >= 0 && box.top >= 0 && box.right <= box.w && box.bottom <= box.h,
    'it shows inside the screen when it has the focus',
  );
  await page.keyboard.press('Enter');
  const after = await page.evaluate(() => ({
    onResults: document.activeElement?.classList.contains('chart-area-results') ?? false,
    top: document.querySelector('.chart-area-results').getBoundingClientRect().top,
    h: innerHeight,
    scrolled: scrollY,
  }));
  expect('flow skip link', after.onResults, 'Enter puts the focus on the results column');
  expect(
    'flow skip link',
    after.top < after.h && after.scrolled > 0,
    `the results are in view (top ${Math.round(after.top)} of ${after.h}, scrolled ${Math.round(after.scrolled)})`,
  );
  for (const p of page.problems) note('FAIL', 'flow skip link', p);
  await page.close();
}

// where the cells of the name page sit: from 900 px the form and the modules are the left column (one gap apart)
// and the result is the right column, with the suggestions in a row of their own below both; below 900 px the result
// comes right after the form and the modules after it (the result is what the user came for), and the three
// characters of the name stand side by side
for (const [name, vp, wide] of [
  ['desktop', 'desktop', true],
  ['900 px', { width: 900, height: 900, deviceScaleFactor: 1 }, true],
  ['899 px', { width: 899, height: 900, deviceScaleFactor: 1 }, false],
  ['phone', 'phone', false],
]) {
  const page = await newPage(vp, 'light', 'en');
  await page.goto(`${BASE}#/name`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.name-char');
  const m = await page.evaluate(() => {
    const box = (sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
    };
    const chars = [...document.querySelectorAll('.name-char')].map((e) =>
      Math.round(e.getBoundingClientRect().top),
    );
    return {
      form: box('.name-area-form'),
      modules: box('.name-area-modules'),
      result: box('.name-area-result'),
      suggest: box('.name-area-suggest'),
      chars,
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const tag = `flow name place ${name}`;
  if (wide) {
    expect(tag, m.result.left >= m.form.right, 'the result is the right column');
    expect(
      tag,
      Math.abs(m.modules.left - m.form.left) < 1 &&
        Math.abs(m.modules.top - m.form.bottom - 12) < 1,
      'the modules sit one gap under the form',
    );
    expect(tag, Math.abs(m.result.top - m.form.top) < 1, 'the result starts next to the form');
    expect(
      tag,
      m.suggest.top >= Math.max(m.modules.bottom, m.result.bottom) &&
        Math.abs(m.suggest.left - m.form.left) < 1,
      'the suggestions take a row of their own below both',
    );
  } else {
    expect(tag, m.form.bottom <= m.result.top, 'the result comes right after the form');
    expect(tag, m.result.bottom <= m.modules.top, 'the modules come after the result');
    expect(tag, m.modules.bottom <= m.suggest.top, 'the suggestions come last');
  }
  expect(
    tag,
    m.chars.length >= 3 && m.chars.every((top) => top === m.chars[0]),
    `the characters stand in one row (${m.chars.join(', ')})`,
  );
  expect(tag, m.over <= 0, `the page does not scroll sideways (by ${m.over}px)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// accessibility rules of axe-core (WCAG 2.2 A and AA, and best practice) on every route, every compare tab and the
// settings dialog, on a desktop in English and on a phone in Chinese in the dark scheme: one violation fails. What
// axe cannot see: content in a closed `<details>`, and everything that needs a person (reading order, wording).
{
  const axeSource = fs.readFileSync(
    createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
    'utf8',
  );
  const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
  for (const [label, vp, scheme, language, deep] of [
    ['desktop en light', 'desktop', 'light', 'en', true],
    ['phone zh dark', 'phone', 'dark', 'zh', false],
  ]) {
    const page = await newPage(vp, scheme, language);
    await page.setBypassCSP(true); // axe is injected as a script
    const audit = async (what) => {
      await page.evaluate(axeSource);
      const found = await page.evaluate(async (tags) => {
        const r = await axe.run(document, {
          runOnly: { type: 'tag', values: tags },
          resultTypes: ['violations'],
        });
        return r.violations.map(
          (v) =>
            `${v.id} x${v.nodes.length} (${v.nodes
              .slice(0, 2)
              .map((n) => n.target.join(' '))
              .join(' | ')})`,
        );
      }, TAGS);
      expect(
        `flow axe ${label}`,
        found.length === 0,
        `${what}: ${found.length ? found.join('; ') : 'no violations'}`,
      );
    };
    for (const route of ['chart', 'name', 'compare', 'rules', 'learn']) {
      await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
      if (route === 'name') await page.waitForSelector('.name-char');
      await audit(route);
    }
    if (deep) {
      await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
      const tabs = await page.$$('.tabs button');
      for (const [i, tab] of tabs.entries()) {
        await tab.click();
        // the forms of the family and the partner tabs appear when a person is added
        await page.evaluate(() => {
          for (const b of document.querySelectorAll('button'))
            if (/^Add\b/.test(b.textContent.trim())) b.click();
        });
        await new Promise((r) => setTimeout(r, 200));
        await audit(`compare tab ${i + 1}`);
      }
      await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
      await page.evaluate(() =>
        [...document.querySelectorAll('header button')]
          .find((b) => b.textContent.includes('⚙'))
          ?.click(),
      );
      await page.waitForSelector('dialog[open]');
      await audit('settings dialog');
    }
    for (const p of page.problems) note('FAIL', `flow axe ${label}`, p);
    await page.close();
  }
}

// the chart page on a wide screen: from 1500 px the page is 1480 px wide, the four pillars span the results and the
// other result cards lie in rows of two, as tall as the taller of the pair; at 1499 px it is the one-column page of
// 1100 px
for (const [name, width, wide] of [
  ['1920 px', 1920, true],
  ['1500 px', 1500, true],
  ['1499 px', 1499, false],
]) {
  const page = await newPage({ width, height: 1080, deviceScaleFactor: 1 }, 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const m = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.chart-area-results > section.card')].map((c) => {
      const r = c.getBoundingClientRect();
      return {
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top + scrollY),
        height: Math.round(r.height),
        pillars: c.classList.contains('chart-pillars'),
      };
    });
    const res = document.querySelector('.chart-area-results').getBoundingClientRect();
    return {
      cards,
      resLeft: Math.round(res.left),
      resRight: Math.round(res.right),
      shell: Math.round(document.querySelector('.shell').getBoundingClientRect().width),
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const tag = `flow wide chart ${name}`;
  const lefts = [...new Set(m.cards.map((c) => c.left))];
  if (wide) {
    const [pillars, a, b] = m.cards;
    expect(
      tag,
      pillars.pillars && pillars.left === m.resLeft && pillars.right === m.resRight,
      'the four pillars span both columns',
    );
    expect(tag, lefts.length === 2, `the other cards lie in two columns (${lefts.join(', ')})`);
    expect(
      tag,
      a.top === b.top && a.height === b.height && a.left < b.left,
      'a row of two cards: same top, same height',
    );
    expect(
      tag,
      m.shell >= Math.min(1504, width),
      `the page is as wide as the screen allows up to 1504 px (${m.shell})`,
    );
  } else {
    expect(
      tag,
      lefts.length === 1 && m.shell <= 1124,
      `one column of cards in a page of at most 1124 px (${lefts.length} columns, ${m.shell} px)`,
    );
  }
  expect(tag, m.over <= 0, `the page does not scroll sideways (by ${m.over}px)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// the time zone field: a name that is not (yet) a zone is not passed on, so the results stay while it is typed; the field
// says so, and on blur it shows the last zone again
{
  const page = await newPage('desktop', 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const tz = await page.evaluateHandle(() =>
    [...document.querySelectorAll('label')]
      .find((l) => l.textContent.startsWith('Time zone'))
      ?.querySelector('input'),
  );
  await tz.focus();
  await tz.evaluate((e) => e.select());
  await page.keyboard.type('Asia/Sh');
  const typed = await page.evaluate(
    (el) => ({
      value: el.value,
      cards: document.querySelectorAll('.chart-area-results > section.card').length,
      error: !!document.querySelector('.chart-area-results > section.card.error'),
      note: el.parentElement.querySelector('[role="status"]')?.textContent ?? '',
    }),
    tz,
  );
  expect('flow time zone', typed.value === 'Asia/Sh', 'what is typed stays on screen');
  expect(
    'flow time zone',
    typed.cards >= 6 && !typed.error,
    `the results stay while a zone is typed (${typed.cards} cards)`,
  );
  expect(
    'flow time zone',
    typed.note === 'Unknown time zone.',
    'the field says that the text is not a zone',
  );
  await page.keyboard.press('Tab');
  expect(
    'flow time zone',
    (await tz.evaluate((e) => e.value)) === 'Asia/Shanghai',
    'on blur the field shows the last zone again',
  );
  for (const p of page.problems) note('FAIL', 'flow time zone', p);
  await page.close();
}

// the name page: the headline of the result is a whole number with a word for it; the notes of the suggestions are
// in one closed details; from 1000 px the names of a page stand in two columns, the first half down the left one,
// and below that in one
for (const [name, vp, wide] of [
  ['desktop', 'desktop', true],
  ['900 px', { width: 900, height: 900, deviceScaleFactor: 1 }, false],
  ['phone', 'phone', false],
]) {
  const page = await newPage(vp, 'light', 'en');
  await page.goto(`${BASE}#/name`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.name-char');
  const tag = `flow name list ${name}`;
  const head = await page.evaluate(() => ({
    num: document.querySelector('.name-total-num')?.textContent ?? '',
    band: document.querySelector('.name-band')?.textContent ?? '',
  }));
  expect(
    tag,
    /^\d+$/.test(head.num) && /fit$/.test(head.band),
    `the headline is a whole number and a word (${head.num}, ${head.band})`,
  );
  await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === 'Suggest')
      ?.click(),
  );
  await page.waitForSelector('.name-suggest-list > li', { timeout: 20000 });
  const m = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.name-suggest-list > li')];
    const lefts = items.map((li) => Math.round(li.getBoundingClientRect().left));
    const notes = document.querySelector('details.name-notes');
    return {
      n: items.length,
      lefts,
      columns: [...new Set(lefts)],
      notesClosed: notes ? !notes.open : null,
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(
    tag,
    m.n >= 4 && m.notesClosed === true,
    `the notes are closed under the summary line (${m.n} names)`,
  );
  if (wide) {
    const half = Math.ceil(m.n / 2);
    expect(
      tag,
      m.columns.length === 2 &&
        m.lefts[half - 1] === m.columns[0] &&
        m.lefts[half] === m.columns[1],
      `two columns, the first ${half} names on the left (${m.columns.join(', ')})`,
    );
  } else {
    expect(tag, m.columns.length === 1, `one column (${m.columns.join(', ')})`);
  }
  expect(tag, m.over <= 0, `the page does not scroll sideways (by ${m.over}px)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// the shortlist: a star on the result and one on a suggestion put two names in the card (best first), a reload brings
// them back from the profile in the browser's storage, and the card fits the screen
for (const [name, vp] of [
  ['desktop', 'desktop'],
  ['phone', 'phone'],
]) {
  const page = await newPage(vp, 'light', 'en');
  const tag = `flow shortlist ${name}`;
  await page.goto(`${BASE}#/name`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.name-char');
  const measure = () =>
    page.evaluate(() => ({
      rows: document.querySelectorAll('.name-shortlist > li').length,
      scores: [...document.querySelectorAll('.name-short-score')].map((e) =>
        Number(e.textContent),
      ),
      over: document.documentElement.scrollWidth - innerWidth,
      cardRight: Math.round(
        document.querySelector('.name-shortlist-card').getBoundingClientRect().right,
      ),
      width: innerWidth,
      pressed: document.querySelector('.name-total .name-star')?.getAttribute('aria-pressed'),
    }));
  await page.click('.name-total .name-star');
  await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === 'Suggest')
      ?.click(),
  );
  await page.waitForSelector('.name-suggest-list > li .name-star', { timeout: 20000 });
  await page.click('.name-suggest-list > li .name-star');
  await new Promise((r) => setTimeout(r, 400));
  const before = await measure();
  expect(
    tag,
    before.rows === 2 && before.scores.every(Number.isFinite),
    `two names with scores (${before.scores.join(', ')})`,
  );
  expect(tag, before.scores[0] >= before.scores[1], 'best first');
  expect(
    tag,
    before.over <= 0 && before.cardRight <= before.width,
    `the card fits the screen (sideways by ${before.over}px)`,
  );
  // every load of a flow page starts with `localStorage.clear()` (a first visit): copy what the profile saved and put it
  // back after that, so that the reload restores from storage like a visitor who comes back
  const stored = await page.evaluate(() => Object.entries(localStorage));
  expect(
    tag,
    stored.some(([, value]) => value.includes('"shortlist"')),
    'the names are in the saved profile',
  );
  await page.evaluateOnNewDocument((entries) => {
    for (const [key, value] of entries) localStorage.setItem(key, value);
  }, stored);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.name-char');
  const after = await measure();
  expect(
    tag,
    after.rows === 2 && after.pressed === 'true',
    `the names come back after a reload (${after.rows}, star ${after.pressed})`,
  );
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// the text size of the browser: every text of the page follows the root font size (rem units), and a large size does not
// push the page sideways: 200% on a desktop, 150% on a phone. A page set in px ignores this setting of the browser. The
// text is set in DejaVu Sans, one of the widest fonts a machine has (the system font of a CI runner is wider than the
// one of a developer's machine, and one unbreakable part of a table once stuck out of the page there and nowhere else).
for (const [name, vp, percent] of [
  ['desktop 200%', 'desktop', 200],
  ['phone 150%', 'phone', 150],
]) {
  const page = await newPage(vp, 'light', 'en');
  const tag = `flow text size ${name}`;
  for (const route of ['chart', 'name', 'compare', 'rules', 'learn']) {
    await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
    if (route === 'name') await page.waitForSelector('.name-char');
    const m = await page.evaluate((percent) => {
      const sizes = () =>
        [...document.querySelectorAll('body *')]
          .filter(
            (e) =>
              !e.closest('svg') &&
              [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()),
          )
          .map((e) => ({
            name: `${e.tagName.toLowerCase()}.${typeof e.className === 'string' ? e.className.split(' ')[0] : ''}`,
            px: Number.parseFloat(getComputedStyle(e).fontSize),
          }));
      document.body.style.setProperty(
        'font-family',
        '"DejaVu Sans", Verdana, sans-serif',
        'important',
      );
      const before = sizes();
      document.documentElement.style.setProperty('font-size', `${percent}%`, 'important');
      const after = sizes();
      const stuck = before.flatMap((a, i) =>
        after[i] && after[i].px / a.px < (percent / 100) * 0.95
          ? [`${a.name} ${a.px}->${after[i].px}`]
          : [],
      );
      const over = document.documentElement.scrollWidth - innerWidth;
      // what sticks out of the page, and is not inside something that scrolls
      const outside = [];
      for (const e of document.querySelectorAll('body *')) {
        if (e.closest('svg') && e.tagName !== 'svg') continue;
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.right <= innerWidth + 1) continue;
        let box = e.parentElement;
        while (
          box &&
          box !== document.documentElement &&
          !['auto', 'scroll'].includes(getComputedStyle(box).overflowX)
        )
          box = box.parentElement;
        if (box === document.documentElement || !box)
          outside.push(
            `${e.tagName.toLowerCase()}.${typeof e.className === 'string' ? e.className.split(' ')[0] : ''} (${Math.round(r.width)} px wide)`,
          );
      }
      document.body.style.removeProperty('font-family');
      document.documentElement.style.removeProperty('font-size'); // the next route starts at the normal size
      return {
        n: before.length,
        stuck: [...new Set(stuck)].slice(0, 4),
        over,
        outside: [...new Set(outside)].slice(0, 4),
      };
    }, percent);
    expect(
      `${tag} ${route}`,
      m.stuck.length === 0,
      `all ${m.n} texts follow the text size${m.stuck.length ? `, but not ${m.stuck.join(', ')}` : ''}`,
    );
    expect(
      `${tag} ${route}`,
      m.over <= 0,
      `the page does not scroll sideways (by ${m.over}px${m.outside.length ? `: ${m.outside.join(', ')}` : ''})`,
    );
  }
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// Windows high contrast (forced colours): the browser swaps the colours of the page for those of the system. The states
// that a colour alone showed have a second cue (a thicker border, bold, underline), and the bars and the gauge a fill
{
  const page = await newPage('desktop', 'light', 'en');
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: 'light' },
    { name: 'forced-colors', value: 'active' },
  ]);
  const tag = 'flow forced colors';
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const m = await page.evaluate(() => {
    const st = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
    const w = (sel) => Number.parseFloat(st(sel, 'borderTopWidth'));
    return {
      forced: matchMedia('(forced-colors: active)').matches,
      current: w('nav a[aria-current="page"]'),
      other: w('nav a:not([aria-current])'),
      underline: st('nav a[aria-current="page"]', 'textDecorationLine'),
      dm: w('.pcol.dm'),
      plain: w('.pcol:not(.dm)'),
      fill: st('.bar i', 'backgroundColor'),
      mark: st('.gauge .mark', 'backgroundColor'),
      canvas: st('.card', 'backgroundColor'),
    };
  });
  expect(tag, m.forced, 'forced colours are on');
  expect(
    tag,
    m.current > m.other && m.underline.includes('underline'),
    `the current page is marked without a colour (border ${m.current} against ${m.other}, ${m.underline})`,
  );
  expect(
    tag,
    m.dm > m.plain,
    `the day-master card has a thicker border (${m.dm} against ${m.plain})`,
  );
  expect(
    tag,
    m.fill !== m.canvas && m.mark !== m.canvas,
    `the bars and the gauge mark are filled (${m.fill}, ${m.mark} on ${m.canvas})`,
  );
  await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
  const tabs = await page.evaluate(() => {
    const w = (e) => Number.parseFloat(getComputedStyle(e).borderTopWidth);
    return {
      on: w(document.querySelector('.tabs button.on')),
      off: w(document.querySelector('.tabs button:not(.on)')),
    };
  });
  expect(
    tag,
    tabs.on > tabs.off,
    `the selected tab has a thicker border (${tabs.on} against ${tabs.off})`,
  );
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// an error that no boundary sees (a timer, a promise nobody awaits): the page says so in a banner, which can be dismissed,
// and keeps working. The events are dispatched on the window, as the browser does it for the page's own scripts: an error
// thrown by a function that puppeteer made is reported as a muted "Script error." without the error, and a rejection of
// it raises no event, so such a function cannot play the page's own code.
{
  const page = await newPage('desktop', 'light', 'en');
  const tag = 'flow error banner';
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const banner = () =>
    page.evaluate(() => {
      const b = document.querySelector('header + section.card.error[role="alert"]');
      return b ? { text: b.textContent, nav: b.nextElementSibling?.tagName === 'NAV' } : null;
    });
  expect(tag, (await banner()) === null, 'no banner while nothing fails');
  await page.evaluate(() => {
    window.dispatchEvent(
      new ErrorEvent('error', {
        error: new Error('deliberate timer error'),
        message: 'deliberate timer error',
      }),
    );
  });
  await page.waitForSelector('header + section.card.error[role="alert"]');
  const first = await banner();
  expect(
    tag,
    first.text.includes('Something went wrong.') &&
      first.text.includes('deliberate timer error') &&
      first.nav,
    'an error that nothing caught shows the banner above the navigation',
  );
  await page.evaluate(() =>
    [...document.querySelectorAll('section.card.error button')]
      .find((b) => b.textContent === 'Dismiss')
      ?.click(),
  );
  expect(tag, (await banner()) === null, 'Dismiss hides it');
  await page.evaluate(() => {
    const e = new Event('unhandledrejection');
    e.reason = new Error('deliberate promise error');
    window.dispatchEvent(e);
  });
  await page.waitForSelector('header + section.card.error[role="alert"]');
  expect(
    tag,
    (await banner()).text.includes('deliberate promise error'),
    'a promise that nobody awaits shows it too',
  );
  const cards = await page.evaluate(
    () => document.querySelectorAll('.chart-area-results > section.card').length,
  );
  expect(tag, cards >= 6, `the page keeps working (${cards} result cards)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// offline, before the files are saved (no service worker): a page whose files are not here says so, with a Retry that
// works once the network is back. A stylesheet that failed to preload used to leave the name page on "Loading" with an
// error that nothing handled (a `.then(done, failed)` on a dynamic import is moved inside the build's preload wrapper).
// The failed requests are the point of the flow, so they are taken out of the page's problems.
{
  const page = await newPage('desktop', 'light', 'en');
  const tag = 'flow offline lazy';
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  await page.setOfflineMode(true);
  await page.evaluate(() => {
    location.hash = '#/name';
  });
  await page.waitForSelector('main [role="alert"]', { timeout: 15000 });
  const failed = await page.evaluate(() => ({
    text: document.querySelector('main')?.textContent ?? '',
    banner: !!document.querySelector('header + section.card.error[role="alert"]'),
    retry: [...document.querySelectorAll('main button')].some(
      (b) => b.textContent.trim() === 'Retry',
    ),
  }));
  expect(
    tag,
    failed.text.includes('could not be loaded') && failed.retry,
    'the name page says that it could not be loaded, with a Retry',
  );
  expect(
    tag,
    !failed.banner,
    'and no error goes unhandled (the banner of uncaught errors stays away)',
  );
  await page.setOfflineMode(false);
  await page.evaluate(() =>
    [...document.querySelectorAll('main button')]
      .find((b) => b.textContent.trim() === 'Retry')
      ?.click(),
  );
  await page.waitForSelector('.name-char', { timeout: 15000 });
  expect(tag, true, 'Retry loads the page once the network is back');
  page.problems = page.problems.filter(
    (p) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource|request failed/.test(p),
  );
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// offline with the service worker: the first visit saves every file of the build (one cache, as many entries as files),
// says so, and after that a reload, the pages that were never opened, the data chunks, the suggestion worker and the
// city search all work with the network off
{
  const countFiles = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .reduce(
        (n, e) =>
          n + (e.isDirectory() ? countFiles(path.join(dir, e.name)) : e.name === 'sw.js' ? 0 : 1),
        0,
      );
  const page = await newPage('desktop', 'light', 'en', DEFAULT_NOW, { serviceWorker: true });
  const tag = 'flow offline worker';
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(
    async () =>
      !!(await navigator.serviceWorker.getRegistration())?.active &&
      (await caches.keys()).some((k) => k.startsWith('auspex-')),
    { timeout: 30000 },
  );
  await page.waitForSelector('section.card[role="status"]');
  const saved = await page.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.startsWith('auspex-'));
    return {
      entries: (await (await caches.open(key)).keys()).length,
      notice: document.querySelector('section.card[role="status"]')?.textContent ?? '',
      controlled: !!navigator.serviceWorker.controller,
    };
  });
  expect(
    tag,
    saved.entries === countFiles(DIST),
    `every file of the build is saved (${saved.entries} of ${countFiles(DIST)})`,
  );
  expect(
    tag,
    saved.controlled && saved.notice.includes('Saved for offline use'),
    'the worker controls the page and the page says that it is saved',
  );
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.chart-area-results > section.card', { timeout: 15000 });
  expect(tag, true, 'a reload with the network off opens the app');
  await page.evaluate(() => {
    location.hash = '#/name';
  });
  await page.waitForSelector('.name-char', { timeout: 15000 });
  await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === 'Suggest')
      ?.click(),
  );
  await page.waitForSelector('.name-suggest-list > li', { timeout: 20000 });
  expect(tag, true, 'the name page, its data and the suggestions (a worker) work offline');
  await page.evaluate(() => {
    location.hash = '#/chart';
  });
  const search = await page.waitForSelector('input[placeholder*="city"]');
  await search.focus();
  await page.keyboard.type('Par');
  await page.waitForFunction(() => document.querySelectorAll('.city-results button').length > 0, {
    timeout: 10000,
  });
  expect(tag, true, 'the city search finds cities offline');
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// the person blocks of the Family tab: the body folds to the birth in one line. A parent that is being entered is open; "Done"
// folds it (on a phone the table is then two short blocks away, not two forms); a complete parent that comes back with the
// profile starts folded on a phone and open on a desktop
for (const [name, vp, folded] of [
  ['phone', 'phone', true],
  ['desktop', 'desktop', false],
]) {
  const page = await newPage(vp, 'light', 'en');
  const tag = `flow person fold ${name}`;
  await page.goto(`${BASE}#/compare`, { waitUntil: 'networkidle0' });
  await click(page, '.tabs button', 'Family');
  await click(page, 'button', 'Add the father');
  await click(page, 'button', 'Add the mother');
  await setValue(page, 'fieldset.family-person input[type=date]', '1988-03-04');
  await setValue(page, 'fieldset.family-person input[type=date]', '1990-09-20', 1);
  await sleep(300);
  const state = () =>
    page.evaluate(() => {
      const h = (e) => Math.round(e.getBoundingClientRect().height);
      const people = [...document.querySelectorAll('fieldset.family-person')];
      return {
        open: people.map((p) => p.querySelector('details').open),
        heights: people.map(h),
        briefs: people.map((p) => p.querySelector('summary').textContent),
        table: Math.round(
          document.querySelector('.compare-table')?.getBoundingClientRect().top + scrollY,
        ),
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
  const opened = await state();
  expect(
    tag,
    opened.open.every(Boolean) &&
      opened.briefs[0].startsWith('1988-03-04') &&
      opened.briefs[1].startsWith('1990-09-20'),
    `both are open while entered, the summaries show the births (${opened.briefs.join(' | ')})`,
  );
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('.family-person-body button'))
      if (b.textContent === 'Done') b.click();
  });
  await sleep(200);
  const closed = await state();
  expect(
    tag,
    closed.open.every((o) => !o),
    'Done folds both',
  );
  expect(
    tag,
    closed.heights.every((x, i) => x < opened.heights[i] / 2),
    `each block is less than half as high (${opened.heights.join(', ')} -> ${closed.heights.join(', ')} px)`,
  );
  expect(
    tag,
    closed.table < opened.table - (folded ? 300 : 150),
    `the table moves up (${opened.table} -> ${closed.table} px)`,
  );
  await page.evaluate(() => document.querySelector('.family-person-body summary').click());
  await sleep(150);
  expect(tag, (await state()).open[0] === true, 'the summary opens a block again');
  // a reload: the parents come back from the profile, folded on a phone and open on a desktop
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('.family-person-body button'))
      if (b.textContent === 'Done') b.click();
  });
  await sleep(300);
  const stored = await page.evaluate(() => Object.entries(localStorage));
  await page.evaluateOnNewDocument((entries) => {
    for (const [key, value] of entries) localStorage.setItem(key, value);
  }, stored);
  await page.reload({ waitUntil: 'networkidle0' });
  await click(page, '.tabs button', 'Family');
  await sleep(300);
  const back = await state();
  expect(
    tag,
    back.open.length === 2 && back.open.every((o) => o === !folded),
    `back from the profile the blocks are ${folded ? 'folded' : 'open'} (${back.open.join(', ')})`,
  );
  expect(tag, back.over <= 0, `the page does not scroll sideways (by ${back.over}px)`);
  for (const p of page.problems) note('FAIL', tag, p);
  await page.close();
}

// paper: the dark theme prints light, the input panels, the header and the export card stay off the sheet, and the
// sheet says whose chart it is
{
  const page = await newPage('desktop', 'dark', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  await page.emulateMediaType('print');
  const m = await page.evaluate(() => {
    const shown = (el) => !!el && getComputedStyle(el).display !== 'none';
    const cards = [
      ...document.querySelectorAll('.layout > .stack.chart-area-results > section.card'),
    ];
    const exportCard = [
      ...document.querySelectorAll('.layout > .stack.chart-area-tools > section.card'),
    ].at(-1);
    return {
      header: shown(document.querySelector('header')),
      nav: shown(document.querySelector('nav')),
      input: shown(document.querySelector('.layout > .stack.chart-area-input')),
      tools: shown(document.querySelector('.layout > .stack.chart-area-tools')),
      exportCard: shown(exportCard),
      luckHint: (() => {
        const hint = document
          .querySelector('.chart-area-results fieldset.choice')
          ?.closest('section');
        return hint ? shown(hint) : false;
      })(),
      cards: cards.filter(shown).length,
      head: document.querySelector('.print-head')?.textContent ?? '',
      headShown: shown(document.querySelector('.print-head')),
      bg: getComputedStyle(document.body).backgroundColor,
      text: getComputedStyle(document.body).color,
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(
    'flow print',
    !m.header && !m.nav && !m.input && !m.tools && !m.exportCard && !m.luckHint && m.cards >= 6,
    `header, navigation, input panels, tools, the export card and the luck hint are hidden on paper; ${m.cards} cards remain`,
  );
  expect(
    'flow print',
    m.headShown && m.head.includes('2026-12-01 12:00') && m.head.includes('conventions v'),
    'the sheet starts with the birth, the rules and the profile',
  );
  expect(
    'flow print',
    m.bg === 'rgb(255, 255, 255)' && m.text === 'rgb(0, 0, 0)',
    `the dark theme prints black on white (${m.bg} / ${m.text})`,
  );
  const pdf = await page.pdf({ format: 'A4' });
  const pages = (
    Buffer.from(pdf)
      .toString('latin1')
      .match(/\/Type\s*\/Page[^s]/g) ?? []
  ).length;
  expect(
    'flow print',
    pdf.length > 5000 && pages >= 1,
    `a PDF of ${pages} page(s) is made (${pdf.length} bytes)`,
  );
  await page.emulateMediaType('screen');
  const onScreen = await page.evaluate(
    () => getComputedStyle(document.querySelector('.print-head')).display,
  );
  expect('flow print', onScreen === 'none', 'the print header is hidden on screen');
  for (const p of page.problems) note('FAIL', 'flow print', p);
  await page.close();
}

// the extras card on a phone: four rows, the default chart's 纳音 and stages, no sideways scrolling of the page
{
  const page = await newPage('phone', 'light', 'en');
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  const m = await page.evaluate(() => {
    const table = document.querySelector('.extras-table');
    return {
      rows: table?.querySelectorAll('tbody tr').length ?? 0,
      text: (table?.textContent ?? '').replace(/\s+/g, ' '),
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(
    'flow extras',
    m.rows === 4 &&
      m.text.includes('天河水') &&
      m.text.includes('平地木') &&
      m.text.includes('临官'),
    `four rows with the nayin and the stages of the default chart (${m.rows} rows)`,
  );
  expect('flow extras', m.over <= 0, `the phone page does not scroll sideways (by ${m.over}px)`);
  for (const p of page.problems) note('FAIL', 'flow extras', p);
  await page.close();
}

// luck "now" on a phone, at 2030-05-10: inside the first luck pillar (庚子 from 2028-11-21), the year 庚戌, the month 辛巳
{
  const page = await newPage('phone', 'light', 'en', Date.UTC(2030, 4, 10, 12));
  await page.goto(`${BASE}#/chart`, { waitUntil: 'networkidle0' });
  await selectByLabel(page, 'Gender', 'm');
  await sleep(400);
  const m = await page.evaluate(() => {
    const now = document.querySelector('.luck-now');
    return {
      now: (now?.textContent ?? '').replace(/\s+/g, ' '),
      badges: document.querySelectorAll('.luck .now-badge').length,
      open: document.querySelectorAll('.luck details[open]').length,
      months: document.querySelectorAll('ul.months > li').length,
      over: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(
    'flow luck now',
    /Luck pillar 庚子 2028-11-21 → 2038-11-21/.test(m.now) &&
      /Year 庚戌/.test(m.now) &&
      /Month 辛巳/.test(m.now),
    `the block names the luck pillar, the year and the month (got "${m.now.slice(0, 120)}")`,
  );
  expect(
    'flow luck now',
    m.badges === 3 && m.open === 2 && m.months === 12,
    `three marks, two lists opened, twelve months (got ${m.badges}, ${m.open}, ${m.months})`,
  );
  expect('flow luck now', m.over <= 0, `the phone page does not scroll sideways (by ${m.over}px)`);
  const card = await page.evaluateHandle(() =>
    document.querySelector('ol.luck')?.closest('section'),
  );
  await card.asElement()?.screenshot({ path: path.join(OUT, 'flow-luck-now-phone.png') });
  for (const p of page.problems) note('FAIL', 'flow luck now', p);
  await page.close();
}

async function finish() {
  await browser.close();
  server.close();

  const fails = results.filter((r) => r.level === 'FAIL').length;
  const warns = results.filter((r) => r.level === 'WARN').length;
  const oks = results.filter((r) => r.level === 'ok').length;
  fs.writeFileSync(
    path.join(OUT, 'report.md'),
    `# Browser check\n\n${fails} FAIL, ${warns} WARN, ${oks} checks passed (flows).\n\n` +
      results.map((r) => `- ${r.level} ${r.area}: ${r.msg}`).join('\n') +
      '\n',
  );
  console.log(
    `\n${fails} FAIL, ${warns} WARN, ${oks} flow checks passed; report and screenshots in ${OUT}`,
  );
  process.exit(fails ? 1 : 0);
}

if (!args['no-sweep']) await runSweep();
await finish();
