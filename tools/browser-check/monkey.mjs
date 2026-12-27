// A monkey test of the built site: it feeds every control of every page with awkward input (nothing, "-", ".", huge
// numbers, text for a number, emoji, impossible dates and times) and clicks the buttons, and fails when the page
// breaks: an error of the page (uncaught, or a console error), a part of the page that an error boundary replaced
// by its error card, the banner for an error that nothing caught, or a page without content.
//   node monkey.mjs --dist /path/to/dist --seed 7 --steps 200 --lang en
// The run is repeatable: the same seed gives the same actions, and a failure prints the last ones.
// Packages: see README.md in this directory. Exit code 1 when something broke.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { launch } from './launch.mjs';

const { values: args } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    seed: { type: 'string', default: '1' },
    steps: { type: 'string', default: '150' },
    lang: { type: 'string', default: 'en' },
  },
});
const DIST = path.resolve(args.dist);
const SEED = Number(args.seed);
const STEPS = Number(args.steps);
const ROUTES = ['chart', 'name', 'compare', 'rules', 'learn'];
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

const server = http
  .createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(DIST, p);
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

// mulberry32: a small seeded generator
const rng = (() => {
  let a = SEED >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
const pick = (xs) => xs[Math.floor(rng() * xs.length)];

const TEXTS = [
  '',
  '-',
  '.',
  '0',
  '-0',
  '999',
  '-999',
  '1e3',
  'abc',
  'x'.repeat(200),
  '李',
  '李沐',
  '<script>alert(1)</script>',
  'a b',
  '🙂',
  '116.41',
  '-122.4',
  '1.5',
  '0.001',
  '００',
];
const DATES = [
  '',
  '0000-01-01',
  '0026-12-01',
  '1899-12-31',
  '1900-01-01',
  '2100-12-31',
  '2101-01-01',
  '2026-02-30',
  '2024-02-29',
  '1988-03-04',
  '2026-12-01',
];
const TIMES = ['', '00:00', '23:59', '23:00', '12:30', '24:00'];
// buttons that open a file dialog, download, delete data or lock the profiles: not what this test is about
const SKIP =
  /delete|import|export|download|file|remove all|erase|encrypt|passphrase|new profile|copy$/i;

const setValue = (el, value) =>
  el.evaluate((x, v) => {
    x.value = v;
    x.dispatchEvent(new Event('input', { bubbles: true }));
    x.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);

const browser = await launch();
const problems = [];
const summary = [];
for (const route of ROUTES) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1100, height: 900 });
  await page.evaluateOnNewDocument((lang) => {
    try {
      localStorage.setItem('auspex.lang', lang);
      localStorage.setItem('auspex.nosw', '1'); // no service worker: it would fetch every file at the first visit
    } catch {}
  }, args.lang);
  const errors = [];
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 200)}`);
  });
  await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, route === 'name' ? 1500 : 300));
  let done = 0;
  const last = [];
  for (let step = 0; step < STEPS; step++) {
    const found = await page.$$(
      'input:not([type=hidden]):not([type=file]), select, button, summary, textarea',
    );
    const visible = [];
    for (const el of found) {
      const ok = await el.evaluate((x) => {
        const r = x.getBoundingClientRect();
        return (
          r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden' && !x.disabled
        );
      });
      if (ok) visible.push(el);
    }
    if (!visible.length) break;
    const el = pick(visible);
    const info = await el.evaluate((x) => ({
      tag: x.tagName,
      type: x.type,
      text: (x.textContent || x.getAttribute('aria-label') || x.name || '').trim().slice(0, 22),
      options: x.tagName === 'SELECT' ? [...x.options].map((o) => o.value) : [],
      min: Number(x.min || 0),
      max: Number(x.max || 100),
    }));
    let action;
    try {
      if (info.tag === 'SELECT') {
        action = `select ${pick(info.options)}`;
        await el.select(action.slice(7));
      } else if (info.tag === 'BUTTON' || info.tag === 'SUMMARY') {
        if (SKIP.test(info.text)) continue;
        action = 'click';
        await el.click();
      } else if (info.type === 'checkbox' || info.type === 'radio') {
        action = 'click';
        await el.click();
      } else if (info.type === 'range') {
        const v = String(Math.round(info.min + rng() * (info.max - info.min)));
        action = `range ${v}`;
        await setValue(el, v);
      } else if (info.type === 'date') {
        const v = pick(DATES);
        action = `date ${v}`;
        await setValue(el, v);
      } else if (info.type === 'time') {
        const v = pick(TIMES);
        action = `time ${v}`;
        await setValue(el, v);
      } else {
        const v = pick(TEXTS);
        action = `type ${JSON.stringify(v.slice(0, 20))}`;
        await el.focus();
        await el.evaluate((x) => x.select?.());
        await page.keyboard.press('Backspace');
        if (v) await page.keyboard.type(v, { delay: 0 });
      }
    } catch (e) {
      action = `${action ?? 'action'} (${String(e.message).slice(0, 60)})`; // the element went away: not a failure
    }
    last.push(`${info.tag.toLowerCase()}[${info.type || '-'}] "${info.text}" -> ${action}`);
    if (last.length > 6) last.shift();
    done++;
    await new Promise((r) => setTimeout(r, 40));
    const bad = await page.evaluate(() => {
      const alerts = [...document.querySelectorAll('[role="alert"]')].map((a) => a.textContent);
      const main = document.querySelector('main');
      return {
        boundary: alerts.filter((t) => /failed|出错/.test(t)).map((t) => t.slice(0, 160)),
        banner: alerts.filter((t) => /went wrong|出了点问题/.test(t)).map((t) => t.slice(0, 160)),
        blank: !main || main.textContent.trim().length < 20,
        dialogs: document.querySelectorAll('dialog[open]').length,
      };
    });
    if (bad.boundary.length || bad.banner.length || bad.blank || errors.length) {
      problems.push({
        route,
        step,
        boundary: bad.boundary,
        banner: bad.banner,
        blank: bad.blank,
        errors: [...errors],
        last: [...last],
      });
      break;
    }
    if (bad.dialogs && rng() < 0.4) await page.keyboard.press('Escape');
  }
  summary.push(`${route}: ${done} actions`);
  await context.close();
}
await browser.close();
server.close();
console.log(`monkey seed ${SEED}, ${STEPS} steps, ${args.lang}: ${summary.join(' | ')}`);
if (!problems.length) {
  console.log('no problems');
} else {
  for (const p of problems) {
    console.log(
      `\nPROBLEM on ${p.route} at step ${p.step}: ${JSON.stringify({ boundary: p.boundary, banner: p.banner, blank: p.blank, errors: p.errors })}`,
    );
    console.log(
      `  the last actions (node monkey.mjs --seed ${SEED} --steps ${STEPS} --lang ${args.lang} repeats them):\n   ${p.last.join('\n   ')}`,
    );
  }
  process.exitCode = 1;
}
