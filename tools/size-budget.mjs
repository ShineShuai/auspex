// The size budget of the build: every file of dist/ has a limit (gzipped, in bytes) in tools/size-budget.json, and the check
// fails when a file grows past it, when a file appears that has no limit, or when the total grows past its limit. It is the
// guard against the slow growth that no single change shows (a dependency, a data table, a stylesheet).
//
//   node tools/size-budget.mjs                  check dist/ against the budget (npm run budget, after npm run build)
//   node tools/size-budget.mjs --update         write the budget for the build that is in dist/ (npm run budget:update)
//
// The limit of a file is what it weighs now plus 8%, rounded up to a whole kilobyte: room for a normal change, not for a
// doubling. Raising a limit is a change of tools/size-budget.json that a reviewer sees, with the reason in the commit.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

export const HEADROOM = 0.08;

/** `assets/index-CnMUEO6H.js` is `assets/index.js` in the budget: the hash of the content is not part of the name. */
export const budgetKey = (path) => path.replace(/-[A-Za-z0-9_-]{8}(\.[a-z]+)$/, '$1');

/** Every file of a directory: its budget key, its size and its gzipped size (level 9), the biggest first. */
export function measure(dir) {
  const rows = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const bytes = readFileSync(full);
      const path = relative(dir, full).split(sep).join('/');
      rows.push({
        key: budgetKey(path),
        path,
        raw: bytes.length,
        gzip: gzipSync(bytes, { level: 9 }).length,
      });
    }
  };
  walk(dir);
  return rows.sort((a, b) => b.gzip - a.gzip || (a.key < b.key ? -1 : 1));
}

const roundUpToKb = (bytes) => Math.ceil(bytes / 1024) * 1024;

/** The budget for these sizes: each file and the total at what they weigh plus the headroom. */
export function makeBudget(sizes) {
  const gzip = {};
  for (const s of [...sizes].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    gzip[s.key] = roundUpToKb(s.gzip * (1 + HEADROOM));
  }
  return {
    note: 'Gzipped limits in bytes, one per file of dist/ (the hash of the content is left out of the name). npm run budget checks them; npm run budget:update rewrites them from the build in dist/.',
    totalGzip: roundUpToKb(sizes.reduce((n, s) => n + s.gzip, 0) * (1 + HEADROOM)),
    gzip,
  };
}

/** What is wrong with these sizes against that budget: files over their limit, files without one, the total. */
export function checkBudget(sizes, budget) {
  const violations = [];
  const notes = [];
  for (const s of sizes) {
    const limit = budget.gzip[s.key];
    if (limit === undefined) {
      violations.push(
        `${s.path} is new (${kb(s.gzip)} gzipped) and has no limit: add it with npm run budget:update`,
      );
    } else if (s.gzip > limit) {
      violations.push(`${s.path} is ${kb(s.gzip)} gzipped, over its limit of ${kb(limit)}`);
    }
  }
  const total = sizes.reduce((n, s) => n + s.gzip, 0);
  if (total > budget.totalGzip)
    violations.push(
      `the build is ${kb(total)} gzipped, over its limit of ${kb(budget.totalGzip)}`,
    );
  const present = new Set(sizes.map((s) => s.key));
  for (const key of Object.keys(budget.gzip)) {
    if (!present.has(key))
      notes.push(
        `${key} has a limit but is not in the build any more (npm run budget:update drops it)`,
      );
  }
  return { violations, notes, total };
}

export const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

function main() {
  const { values } = parseArgs({
    options: {
      dist: { type: 'string', default: 'dist' },
      budget: {
        type: 'string',
        default: fileURLToPath(new URL('./size-budget.json', import.meta.url)),
      },
      update: { type: 'boolean', default: false },
    },
  });
  const sizes = measure(values.dist);
  if (values.update) {
    writeFileSync(values.budget, `${JSON.stringify(makeBudget(sizes), null, 2)}\n`);
    console.log(`wrote ${values.budget} for ${sizes.length} files`);
    return;
  }
  const budget = JSON.parse(readFileSync(values.budget, 'utf8'));
  const { violations, notes, total } = checkBudget(sizes, budget);
  const width = Math.max(...sizes.map((s) => s.path.length));
  for (const s of sizes) {
    const limit = budget.gzip[s.key];
    const used = limit ? `${Math.round((100 * s.gzip) / limit)}% of ${kb(limit)}` : 'no limit';
    console.log(
      `${s.path.padEnd(width)}  ${kb(s.raw).padStart(10)}  ${kb(s.gzip).padStart(9)} gz  ${used}`,
    );
  }
  console.log(
    `${'total'.padEnd(width)}  ${' '.repeat(10)}  ${kb(total).padStart(9)} gz  ${Math.round((100 * total) / budget.totalGzip)}% of ${kb(budget.totalGzip)}`,
  );
  for (const n of notes) console.log(`note: ${n}`);
  if (violations.length) {
    for (const v of violations) console.error(`FAIL: ${v}`);
    process.exitCode = 1;
  } else {
    console.log('within the budget');
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
