import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_SELECTION, evaluate } from '../../src/engine';

const p2 = (n: number) => String(n).padStart(2, '0');
const toInput = (x: {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  hourKnown: boolean;
  lon: number;
  tz: string;
  pick: number | undefined;
}) => ({
  date: `${String(x.y).padStart(4, '0')}-${p2(x.mo)}-${p2(x.d)}`,
  time: `${p2(x.h)}:${p2(x.mi)}`,
  hourKnown: x.hourKnown,
  lon: x.lon,
  tz: x.tz,
  pick: x.pick,
});

describe('analyze: robustness', () => {
  it('never throws and every result survives a JSON round trip unchanged (seeded fuzz)', () => {
    fc.assert(
      fc.property(
        fc.record({
          y: fc.integer({ min: 1890, max: 2110 }),
          mo: fc.integer({ min: 0, max: 13 }),
          d: fc.integer({ min: 0, max: 32 }),
          h: fc.integer({ min: -1, max: 25 }),
          mi: fc.integer({ min: -1, max: 61 }),
          hourKnown: fc.boolean(),
          lon: fc.oneof(fc.double({ min: -200, max: 200 }), fc.constant(-0), fc.constant(0)),
          tz: fc.constantFrom('Asia/Shanghai', 'America/New_York', 'Asia/Urumqi', 'Nowhere/Land'),
          pick: fc.constantFrom<number | undefined>(0, 1, 2, undefined),
        }),
        fc.constantFrom('true', 'mean', 'civil'),
        fc.constantFrom('23', '00'),
        (x, solar, rollover) => {
          const a = analyze(toInput(x), { solar, rollover } as { solar: 'true'; rollover: '23' });
          expect(JSON.parse(JSON.stringify(a))).toEqual(a);
          if (a.status === 'ok') {
            const ev = evaluate(
              {
                pillars: a.result.pillars,
                hourKnown: a.hourKnown,
                birth: { utcMs: a.utcMs, localMs: a.localMs, gender: 'm' },
              },
              DEFAULT_SELECTION,
            );
            expect(JSON.parse(JSON.stringify(ev.results))).toEqual(ev.results);
          }
        },
      ),
      { numRuns: 800, seed: 20261206 },
    );
  });

  it('regression: a longitude of -0 does not leak into the (JSON-serialized) receipt', () => {
    const a = analyze(
      { date: '2024-06-15', time: '12:00', hourKnown: true, lon: -0, tz: 'Asia/Shanghai' },
      { solar: 'true', rollover: '23' },
    );
    expect(JSON.stringify(a)).not.toContain('-0,');
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });
});
