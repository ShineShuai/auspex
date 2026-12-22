// Benchmark of the suggest search; not part of `npm test`.
// Run: npx vitest run --config bench/vitest.config.ts
import { expect, it } from 'vitest';
import chars from '../data/chars.json';
import {
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type NameChart,
  suggestNames,
} from '../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc);
const chart: NameChart = { useful: [1, 2], avoid: [4], needs: [1], weighted: [3, 1, 2, 2, 2] };

/** `poolSize` undefined: the whole set of characters, as in the app. */
function time(poolSize: number | undefined, givenLength: 1 | 2, runs = 3) {
  const req = {
    surname: '李',
    chart,
    avoid: [],
    selection: DEFAULT_NAME_SELECTION,
    options: { ...DEFAULT_SUGGEST, givenLength, ...(poolSize && { poolSize }) },
  };
  suggestNames(table, req); // warm up
  // The last scan is cached: a different (ineffective) avoid list makes every run score again.
  const fresh = (i: number) => ({ ...req, avoid: [String(i)] });
  const ms: number[] = [];
  let evaluated = 0;
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    evaluated = suggestNames(table, fresh(i)).evaluated;
    ms.push(performance.now() - t0);
  }
  ms.sort((a, b) => a - b);
  return {
    poolSize,
    givenLength,
    evaluated,
    medianMs: Math.round(ms[Math.floor(ms.length / 2)] ?? 0),
  };
}

it('prints the time of a suggest search for several pool sizes', () => {
  const rows = [time(100, 2), time(240, 2), time(undefined, 2), time(undefined, 1, 5)];
  console.table(rows);
  expect(rows.every((r) => r.evaluated > 0)).toBe(true);
});
