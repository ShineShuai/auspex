// Exploratory checks of the birth form in a real browser: edge dates, the lunar year field,
// custom places, daylight-saving gaps and overlaps, luck, an unknown hour, a share link round trip, 60
// random births against lunar-typescript, and the partner view's pillars for 40 random dates. Exit code 1 when an expectation fails.
//
//   mkdir /tmp/bc && cd /tmp/bc && npm i puppeteer-core @sparticuz/chromium
//   cp <repo>/tools/browser-check/{explore,launch}.mjs . && node explore.mjs --dist <repo>/dist --repo <repo>
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { launch } from './launch.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const DIST = path.resolve(arg('dist', 'dist'));
const REPO = path.resolve(arg('repo', '.'));
const { Solar } = createRequire(path.join(REPO, 'package.json'))('lunar-typescript');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((q, r) => {
  let p = path.join(DIST, decodeURIComponent(q.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => {
    if (e) return void r.writeHead(404).end();
    r.writeHead(200, { 'content-type': MIME[path.extname(p)] ?? 'application/octet-stream' }).end(
      d,
    );
  });
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const browser = await launch();

let failed = 0;
let passed = 0;
const expect = (name, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${detail}`}`);
};
const problems = [];
const openPage = async (url = `${BASE}#/chart`) => {
  // each page is a new visitor: saved profiles must not leak between checks
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.evaluateOnNewDocument(() => {
    if (location.protocol === 'http:') {
      localStorage.clear();
      localStorage.setItem('auspex.nosw', '1'); // no service worker: a flow of check.mjs is about it
    }
  });
  // the birth form is in a sheet: keep it open, and every result tab shown
  await page.evaluateOnNewDocument(() => {
    new MutationObserver(() => {
      for (const d of document.querySelectorAll('dialog.sheet:not([open])'))
        d.setAttribute('open', '');
      for (const p of document.querySelectorAll('.tab-panel[data-off]'))
        p.removeAttribute('data-off');
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.setViewport({ width: 1000, height: 900 });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto(url, { waitUntil: 'networkidle0' });
  return page;
};
const setInput = (page, label, value) =>
  page.evaluate(
    (label, value) => {
      const l = [...document.querySelectorAll('label')].find((x) =>
        x.textContent.trim().startsWith(label),
      );
      const el = l?.querySelector('input,select');
      if (!el) return `NO CONTROL ${label}`;
      if (el.tagName === 'SELECT') {
        el.value = value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return el.value;
    },
    label,
    value,
  );
// innerText, not textContent: the rendered text keeps the spaces and line breaks between elements.
const bodyMatch = (page, re) =>
  // biome-ignore lint/performance/useDomNodeTextContent: see above
  page.evaluate((re) => document.body.innerText.match(new RegExp(re))?.[0] ?? null, re);
/** The four pillars as `年 月 日 时` ("??" for a missing one), read from the Four Pillars card. */
const pillars = (page) =>
  page.evaluate(() => {
    const c = [...document.querySelectorAll('.card')].find((x) =>
      (x.querySelector('h2,h3')?.textContent ?? '').startsWith('Four Pillars'),
    );
    if (!c) return null;
    // biome-ignore lint/performance/useDomNodeTextContent: the rendered text separates stem and branch
    const t = c.innerText.replace(/\s+/g, ' ');
    const g = (lab) =>
      t
        .match(
          new RegExp(
            `${lab}[^甲乙丙丁戊己庚辛壬癸]*([甲乙丙丁戊己庚辛壬癸]) ([子丑寅卯辰巳午未申酉戌亥])`,
          ),
        )
        ?.slice(1, 3)
        .join('') ?? '??';
    return ['Year', 'Month', 'Day', 'Hour'].map(g).join(' ');
  });
const pad = (x) => String(x).padStart(2, '0');

// 1. edge dates and empty fields
let p = await openPage();
expect(
  'the default chart shows four pillars',
  (await pillars(p)) === '丙午 己亥 己酉 庚午',
  await pillars(p),
);
for (const [d, shown, msg] of [
  ['1900-01-01', true, null],
  ['2100-12-31', true, null],
  ['1899-12-31', false, 'Supported range: 1900–2100.'],
  ['2101-01-01', false, 'Supported range: 1900–2100.'],
  ['', false, 'Enter a valid date.'],
]) {
  await setInput(p, 'Date', d);
  await sleep(150);
  expect(
    `date "${d}": pillars ${shown ? 'shown' : 'hidden'}`,
    ((await pillars(p)) !== null) === shown,
  );
  if (msg)
    expect(
      `date "${d}": the message "${msg}"`,
      (await bodyMatch(p, msg.replace(/[.–]/g, '.'))) !== null,
    );
}
await setInput(p, 'Date', '2026-12-01');
await setInput(p, 'Time', '');
await sleep(150);
expect('an empty time says so', (await bodyMatch(p, 'Enter a valid time.')) !== null);

// 2. the lunar year field, key by key (select all, then type)
p = await openPage();
await setInput(p, 'Calendar', 'lunar');
await sleep(150);
const lunarYear = () =>
  p.evaluate(() => document.querySelector('.lunar-field input[type=number]')?.value);
await p.focus('.lunar-field input[type=number]');
await p.keyboard.down('Control');
await p.keyboard.press('KeyA');
await p.keyboard.up('Control');
await p.keyboard.press('Backspace');
for (const k of '1985') {
  await p.keyboard.press(`Digit${k}`);
  await sleep(100);
}
expect(
  'typing 1985 into the lunar year ends at 1985',
  (await lunarYear()) === '1985',
  await lunarYear(),
);
expect(
  'the lunar date note names a Gregorian date of 1985',
  /= 1985-\d\d-\d\d \(Gregorian\)/.test(
    await p.evaluate(() => document.querySelector('.lunar-note')?.textContent ?? ''),
  ),
);
for (const [y, ok] of [
  ['1899', true],
  ['2100', true],
  ['1898', false],
  ['2101', false],
]) {
  await p.evaluate((y) => {
    const el = document.querySelector('.lunar-field input[type=number]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, y);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, y);
  await sleep(120);
  const note = await p.evaluate(() => document.querySelector('.lunar-note')?.textContent ?? '');
  expect(
    `lunar year ${y}: ${ok ? 'a Gregorian date' : 'does not exist'}`,
    ok ? /= \d{4}-/.test(note) : /does not exist/.test(note),
    note,
  );
}

// 3. custom place, daylight saving
p = await openPage();
await setInput(p, 'Place', 'custom');
await sleep(120);
await setInput(p, 'Longitude', '181');
await sleep(120);
expect('longitude 181 is refused', (await bodyMatch(p, 'Longitude must be between')) !== null);
await setInput(p, 'Longitude', '-74');
await setInput(p, 'Time zone', 'Mars/Phobos');
await sleep(120);
expect('an unknown time zone is refused', (await bodyMatch(p, 'Unknown time zone.')) !== null);
await setInput(p, 'Time zone', 'America/New_York');
await setInput(p, 'Clock for', 'civil');
await setInput(p, 'Date', '2026-03-08');
await setInput(p, 'Time', '02:30');
await sleep(200);
expect(
  'a clock time that did not exist asks how to read it',
  (await bodyMatch(p, 'did not exist')) !== null,
);
expect('no pillars until it is resolved', (await pillars(p)) === null);
await p.evaluate(() =>
  [...document.querySelectorAll('input[type=radio]')]
    .find((e) => /UTC/.test(e.closest('label')?.textContent ?? ''))
    ?.click(),
);
await sleep(200);
expect(
  'choosing a reading gives the pillars (02:30 is the 丑 hour)',
  /丑$/.test((await pillars(p)) ?? ''),
  await pillars(p),
);
await setInput(p, 'Date', '2026-11-01');
await setInput(p, 'Time', '01:30');
await sleep(200);
expect(
  'a clock time that happened twice asks which',
  (await bodyMatch(p, 'happened twice')) !== null,
);

// 4. luck, unknown hour, share link round trip
p = await openPage();
await setInput(p, 'Gender', 'f');
await sleep(250);
expect(
  'a woman born in a yang year: luck runs reverse',
  (await bodyMatch(p, 'Runs reverse')) !== null,
);
await p.evaluate(() =>
  [...document.querySelectorAll('label.inline')]
    .find((l) => l.textContent.startsWith('Hour unknown'))
    ?.querySelector('input')
    ?.click(),
);
await sleep(250);
expect(
  'hour unknown: three pillars and an approximate luck start',
  (await pillars(p)) === '丙午 己亥 己酉 ??' && (await bodyMatch(p, 'noon is assumed')) !== null,
  await pillars(p),
);
// the share panel is a system setting; a hash change keeps the chart that was entered
await p.evaluate(() => {
  location.hash = '#/settings/share';
});
await sleep(250);
await p.evaluate(() =>
  [...document.querySelectorAll('input[type=radio]')]
    .find((e) => /birth data/.test(e.closest('label')?.textContent ?? ''))
    ?.click(),
);
await sleep(250);
const link = await p.evaluate(() => document.querySelector('input.link')?.value ?? '');
const p2 = await openPage(link);
const back = await p2.evaluate(() => ({
  gender: [...document.querySelectorAll('label')]
    .find((x) => x.textContent.startsWith('Gender'))
    ?.querySelector('select')?.value,
  unknown: [...document.querySelectorAll('label.inline')]
    .find((l) => l.textContent.startsWith('Hour unknown'))
    ?.querySelector('input')?.checked,
}));
expect(
  'a link with birth data restores gender and the unknown hour',
  back.gender === 'f' && back.unknown === true,
  JSON.stringify(back),
);
expect('and the same pillars', (await pillars(p2)) === '丙午 己亥 己酉 ??');

// 5. the form against lunar-typescript: 60 random births on the Beijing civil clock
// (not 1940-1949: Shanghai kept daylight saving then, and "civil clock (standard time)" removes it by design)
p = await openPage();
await setInput(p, 'Clock for', 'civil');
let seed = 12345;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
let compared = 0;
const wrong = [];
for (const roll of ['23', '00']) {
  await setInput(p, 'Day changes', roll);
  while (compared < (roll === '23' ? 30 : 60)) {
    const y = 1900 + Math.floor(rnd() * 201);
    if (y >= 1940 && y <= 1949) continue;
    const [m, d, h, mi] = [
      1 + Math.floor(rnd() * 12),
      1 + Math.floor(rnd() * 28),
      Math.floor(rnd() * 24),
      Math.floor(rnd() * 60),
    ];
    await setInput(p, 'Date', `${y}-${pad(m)}-${pad(d)}`);
    await setInput(p, 'Time', `${pad(h)}:${pad(mi)}`);
    await sleep(60);
    const l = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar();
    const want = [
      l.getYearInGanZhiExact(),
      l.getMonthInGanZhiExact(),
      roll === '23' ? l.getDayInGanZhiExact() : l.getDayInGanZhi(),
      l.getTimeInGanZhi(),
    ];
    const got = ((await pillars(p)) ?? '').split(' ');
    // the hour stem depends on which day the oracle gives a late 子 hour to: compare the branch only
    const ok =
      got[0] === want[0] &&
      got[1] === want[1] &&
      got[2] === want[2] &&
      got[3]?.[1] === want[3]?.[1];
    compared++;
    if (!ok)
      wrong.push(
        `${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(mi)} roll ${roll}: ${got.join(' ')} against ${want.join(' ')}`,
      );
  }
}
expect(
  `${compared} random births agree with lunar-typescript`,
  wrong.length === 0,
  wrong.slice(0, 3).join(' | '),
);

// 6. the partner view: the partner's pillars for 40 random dates against lunar-typescript (the hour unknown;
// days with a 节 or a 立春 are skipped, because the assumed noon of the partner's clock could fall on either side)
p = await openPage(`${BASE}#/compare`);
await p.evaluate(() => document.querySelectorAll('.tabs button')[3]?.click());
await sleep(150);
await p.evaluate(() => [...document.querySelectorAll('.card > button')][0]?.click());
await sleep(150);
let partnerCompared = 0;
const partnerWrong = [];
while (partnerCompared < 40) {
  const y = 1900 + Math.floor(rnd() * 201);
  const [m, d] = [1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)];
  const at = (h, mi, sec) => Solar.fromYmdHms(y, m, d, h, mi, sec).getLunar();
  const [first, last] = [at(0, 0, 0), at(23, 59, 59)];
  if (
    first.getMonthInGanZhiExact() !== last.getMonthInGanZhiExact() ||
    first.getYearInGanZhiExact() !== last.getYearInGanZhiExact()
  )
    continue;
  await p.evaluate(
    (v) => {
      const el = document.querySelector('fieldset.partner-person input[type=date]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    `${y}-${pad(m)}-${pad(d)}`,
  );
  await sleep(60);
  const got = await p.evaluate(() =>
    ['Year', 'Month', 'Day'].map((k) => {
      const row = [...document.querySelectorAll('.partner-table tbody tr')].find(
        (tr) => tr.querySelector('th')?.textContent === k,
      );
      return row?.querySelectorAll('td')[1]?.textContent ?? '??';
    }),
  );
  const l = at(12, 0, 0);
  const want = [l.getYearInGanZhiExact(), l.getMonthInGanZhiExact(), l.getDayInGanZhiExact()];
  partnerCompared++;
  if (got.join(' ') !== want.join(' '))
    partnerWrong.push(`${y}-${pad(m)}-${pad(d)}: ${got.join(' ')} against ${want.join(' ')}`);
}
expect(
  `${partnerCompared} random partner dates agree with lunar-typescript`,
  partnerWrong.length === 0,
  partnerWrong.slice(0, 3).join(' | '),
);

expect(
  'no console error and no uncaught exception',
  problems.length === 0,
  problems.slice(0, 3).join(' | '),
);
await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
