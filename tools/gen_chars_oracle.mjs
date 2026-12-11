#!/usr/bin/env node
/**
 * Generates test/fixtures/chars-oracle.json: expected values from the independent implementation in
 * shunshi-naming-core (五格 arithmetic, 三才 and 81-number grades, 数理五行), for differential tests of
 * src/engine/name. Seeded and deterministic. Run tools/gen_chars.mjs first (it fills the package cache).
 *
 * Usage: node tools/gen_chars_oracle.mjs [--out test/fixtures/chars-oracle.json] [--cache DIR]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

// Committed JSON must pass `biome ci`, so the generators format their output with the repo's Biome:
// re-running them then leaves the files byte-identical.
function biomeFormat(file) {
  const bin = join(root, 'node_modules', '.bin', 'biome');
  if (!existsSync(bin)) {
    console.warn(`biome not found: run npm ci, then \`npx biome format --write ${file}\``);
    return;
  }
  execFileSync(bin, ['format', '--write', file], { stdio: 'inherit' });
}

const out = resolve(arg('--out', join(root, 'test', 'fixtures', 'chars-oracle.json')));
const cache = resolve(arg('--cache', join(tmpdir(), 'auspex-chars-src')));
const pkg = join(cache, 'node_modules', 'shunshi-naming-core');
if (!existsSync(pkg)) {
  console.error(
    'shunshi-naming-core is not installed in the cache: run node tools/gen_chars.mjs first',
  );
  process.exit(1);
}
const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;
const naming = await import(pathToFileURL(join(pkg, 'dist', 'index.js')).href);

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261209);
const stroke = () => 1 + Math.floor(rnd() * 30);

const wuge = [];
for (const s of [1, 2]) {
  for (const g of [1, 2]) {
    for (let i = 0; i < 40; i++) {
      const surname = Array.from({ length: s }, stroke);
      const given = Array.from({ length: g }, stroke);
      wuge.push({ surname, given, grids: naming.wuge(surname, given) });
    }
  }
}
const numbers = [];
for (let n = 1; n <= 120; n++) {
  numbers.push({ n, level: naming.shuliLevel(n), element: naming.shuliWuxing(n) }); // above 81 reduces by 80
}
const sancai = [];
for (let i = 0; i < 200; i++) {
  const [tian, ren, di] = [1, 2, 3].map(() => 1 + Math.floor(rnd() * 90));
  sancai.push({
    tian,
    ren,
    di,
    combo: naming.sancai(tian, ren, di).combo,
    level: naming.sancai(tian, ren, di).level,
  });
}
writeFileSync(
  out,
  `${JSON.stringify({ meta: { source: 'shunshi-naming-core', version, seed: 20261209 }, wuge, numbers, sancai }, null, 1)}\n`,
);
biomeFormat(out);
console.log(
  `wrote ${out}: ${wuge.length} wuge, ${numbers.length} numbers (1-120), ${sancai.length} sancai`,
);
