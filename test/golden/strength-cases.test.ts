// The strength method against charts whose source says weak or strong (test/fixtures/classic-cases.json).
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../src/engine/modules';
import type { StrengthValue } from '../../src/engine/modules/strength';
import fixture from '../fixtures/classic-cases.json';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';

function pillars(text: string) {
  const [year, month, day, hour] = text.split(' ').map((p) => ({
    stem: STEMS.indexOf(p[0] ?? ''),
    branch: BRANCHES.indexOf(p[1] ?? ''),
  }));
  return { year, month, day, hour };
}

function strengthOf(text: string): StrengthValue | undefined {
  const out = evaluate({ pillars: pillars(text) } as never, {
    enabled: ['tally', 'strength'],
    params: {},
  }) as never as { results: Record<string, { value?: unknown } | null> };
  return out.results.strength?.value as StrengthValue | undefined;
}

describe('strength against stated verdicts', () => {
  it('has well-formed cases', () => {
    expect(fixture.meta.reviewed).toBe(false);
    for (const c of fixture.cases) {
      const p = pillars(c.pillars);
      for (const pillar of Object.values(p)) {
        expect(pillar?.stem).toBeGreaterThanOrEqual(0);
        expect(pillar?.branch).toBeGreaterThanOrEqual(0);
      }
      expect(['weak', 'strong']).toContain(c.verdict);
      expect(c.source.url).toMatch(/^https:\/\//);
    }
  });

  it('agrees with every stated verdict', () => {
    const off = fixture.cases.flatMap((c) => {
      const s = strengthOf(c.pillars);
      const says = (s?.band ?? 2) <= 1 ? 'weak' : (s?.band ?? 2) >= 3 ? 'strong' : 'balanced';
      return says === c.verdict
        ? []
        : [
            `${c.pillars}: the text says ${c.verdict}, the method says ${says} (score ${s?.score.toFixed(1)})`,
          ];
    });
    expect(off).toEqual([]);
  });
});
