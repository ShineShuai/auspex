// The size budget of the build (tools/size-budget.mjs): which file of the build is over its limit.
import { describe, expect, it } from 'vitest';
import {
  type Budget,
  budgetKey,
  checkBudget,
  HEADROOM,
  makeBudget,
  type SizeRow,
} from '../../tools/size-budget.mjs';

// @types/node is not installed: the file goes through a computed module name, with the one function typed here.
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};

const row = (path: string, gzip: number): SizeRow => ({
  key: budgetKey(path),
  path,
  raw: gzip * 3,
  gzip,
});

describe('budgetKey', () => {
  it('leaves the hash of the content out of the name', () => {
    expect(budgetKey('assets/index-CnMUEO6H.js')).toBe('assets/index.js');
    expect(budgetKey('assets/chars-elements-ext-C46vFCG1.js')).toBe(
      'assets/chars-elements-ext.js',
    );
    expect(budgetKey('assets/suggest.worker-BMcW3YBt.js')).toBe('assets/suggest.worker.js');
    expect(budgetKey('assets/NameBody-PZhihbTp.css')).toBe('assets/NameBody.css');
  });

  it('leaves a name that has no hash alone', () => {
    for (const name of [
      'index.html',
      'sw.js',
      'manifest.webmanifest',
      'icons/icon-512.png',
      'favicon.svg',
    ]) {
      expect(budgetKey(name)).toBe(name);
    }
  });
});

describe('makeBudget', () => {
  const sizes = [row('assets/index-AAAAAAAA.js', 100_000), row('index.html', 600)];

  it(`sets every limit at the size plus ${HEADROOM * 100}%, up to a whole kilobyte`, () => {
    const budget = makeBudget(sizes);
    expect(budget.gzip['assets/index.js']).toBe(Math.ceil((100_000 * 1.08) / 1024) * 1024);
    expect(budget.gzip['index.html']).toBe(1024);
    expect(budget.totalGzip).toBe(Math.ceil((100_600 * 1.08) / 1024) * 1024);
  });

  it('is within its own budget', () => {
    expect(checkBudget(sizes, makeBudget(sizes)).violations).toEqual([]);
  });
});

describe('checkBudget', () => {
  const budget: Budget = {
    totalGzip: 300_000,
    gzip: { 'assets/index.js': 120_000, 'assets/gone.js': 10_000 },
  };

  it('accepts a file at its limit and one under it', () => {
    expect(checkBudget([row('assets/index-AAAAAAAA.js', 120_000)], budget).violations).toEqual([]);
    expect(checkBudget([row('assets/index-BBBBBBBB.js', 90_000)], budget).violations).toEqual([]);
  });

  it('names a file over its limit, with both sizes', () => {
    const { violations } = checkBudget([row('assets/index-AAAAAAAA.js', 125_000)], budget);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatch(
      /assets\/index-AAAAAAAA\.js is 122\.1 KB gzipped, over its limit of 117\.2 KB/,
    );
  });

  it('fails a file that has no limit, and says how to add it', () => {
    const { violations } = checkBudget([row('assets/extra-CCCCCCCC.js', 1_000)], budget);
    expect(violations[0]).toMatch(/extra-CCCCCCCC\.js is new .* npm run budget:update/);
  });

  it('fails when the total is over, though every file is within its limit', () => {
    const wide: Budget = { totalGzip: 150_000, gzip: { 'a.js': 100_000, 'b.js': 100_000 } };
    const { violations } = checkBudget([row('a.js', 80_000), row('b.js', 80_000)], wide);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatch(/the build is 156\.3 KB gzipped, over its limit of 146\.5 KB/);
  });

  it('only notes a limit for a file that is no longer in the build', () => {
    const { violations, notes } = checkBudget([row('assets/index-AAAAAAAA.js', 1_000)], budget);
    expect(violations).toEqual([]);
    expect(notes).toEqual([
      expect.stringContaining('assets/gone.js has a limit but is not in the build'),
    ]);
  });
});

describe('the budget of the repository', () => {
  const budget = JSON.parse(
    readFileSync(new URL('../../tools/size-budget.json', import.meta.url), 'utf8'),
  ) as Budget;

  it('has a whole-kilobyte limit for every file and a total that holds them all', () => {
    const limits = Object.values(budget.gzip);
    expect(limits.length).toBeGreaterThan(10);
    for (const limit of [...limits, budget.totalGzip]) expect(limit % 1024).toBe(0);
    expect(budget.totalGzip).toBeLessThanOrEqual(limits.reduce((a, b) => a + b, 0));
  });

  it('holds the entry file to a size that a phone can fetch quickly (under 140 KB gzipped)', () => {
    expect(budget.gzip['assets/index.js']).toBeLessThanOrEqual(140 * 1024);
  });
});
