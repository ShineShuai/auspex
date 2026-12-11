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

function time(poolSize: number, givenLength: 1 | 2, runs = 3) {
  const req = {
    surname: '李',
    chart,
    avoid: [],
    selection: DEFAULT_NAME_SELECTION,
    options: { ...DEFAULT_SUGGEST, poolSize, givenLength },
  };
  suggestNames(table, req); // warm up
  const ms: number[] = [];
  let evaluated = 0;
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    evaluated = suggestNames(table, req).evaluated;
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
  const rows = [time(100, 2), time(160, 2), time(240, 2), time(400, 1, 5)];
  console.table(rows);
  expect(rows.every((r) => r.evaluated > 0)).toBe(true);
});
