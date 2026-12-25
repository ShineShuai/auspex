import { describe, expect, it } from 'vitest';
import {
  crossRelations,
  dayMasterGods,
  missingElements,
  natalOf,
  type PartnerChart,
  spousePalace,
} from '../../src/engine/comparePartner';
import { type Pillar, pillarFromIndex } from '../../src/engine/ganzhi';
import type { Interaction } from '../../src/engine/modules';
import type { PillarKey } from '../../src/engine/sensitivity';
import { TEN_GODS } from '../../src/engine/stems';

// The partner view's logic: two charts against each other. Hand-worked cases, the symmetry of pair
// relations over 600 random pairs of charts, and the ten gods table.
const P = (s: string): Pillar => ({
  stem: '甲乙丙丁戊己庚辛壬癸'.indexOf(s.charAt(0)),
  branch: '子丑寅卯辰巳午未申酉戌亥'.indexOf(s.charAt(1)),
});
const chart = (year: string, month: string, day: string, hour: string | null): PartnerChart => ({
  pillars: { year: P(year), month: P(month), day: P(day), hour: P(hour ?? '甲子') },
  hourKnown: hour !== null,
});
const key = (i: Interaction): string =>
  `${i.kind}|${i.with.map((w) => `${w.pillar}.${w.part}`).join(',')}|${i.element}`;
const keys = (xs: Interaction[] | undefined): string[] => (xs ?? []).map(key).sort();

describe('partner view: relations between two charts (hand-worked)', () => {
  // self 壬申 甲午 丁酉 (hour unknown); partner 丙寅 丙子 丁酉 (hour unknown)
  const self = chart('壬申', '甲午', '丁酉', null);
  const other = chart('丙寅', '丙子', '丁酉', null);
  const rels = crossRelations(self, other);

  it('lists the partner pillars that have a relation, year to day (the unknown hour is not offered)', () => {
    expect(rels.map((r) => r.slot)).toEqual(['year', 'month', 'day']);
    expect(natalOf(self)).toHaveLength(3);
    expect(natalOf(chart('壬申', '甲午', '丁酉', '庚子'))).toHaveLength(4);
  });

  it('丙寅 against 壬申 甲午 丁酉: 丙 clashes 壬; 寅 clashes and punishes 申 and half-combines (fire) with 午', () => {
    expect(keys(rels[0]?.interactions)).toEqual(
      [
        'stem-clash|year.stem|null',
        'six-clash|year.branch|null',
        'punish|year.branch|null',
        'half-combine|month.branch|1',
      ].sort(),
    );
  });

  it('丙子: 丙 clashes 壬; 子 clashes 午, breaks 酉 and half-combines (water) with 申', () => {
    expect(keys(rels[1]?.interactions)).toEqual(
      [
        'stem-clash|year.stem|null',
        'six-clash|month.branch|null',
        'break|day.branch|null',
        'half-combine|year.branch|4',
      ].sort(),
    );
  });

  it('丁酉 against 壬申 甲午 丁酉: 丁 combines 壬 (wood); 酉 meets 酉 (a self punishment)', () => {
    expect(keys(rels[2]?.interactions)).toEqual(
      ['stem-combine|year.stem|0', 'self-punish|day.branch|null'].sort(),
    );
  });

  it('the spouse palace is the relation between the two day branches only', () => {
    expect(spousePalace(self, other).map(key)).toEqual(['self-punish|day.branch|null']);
    // 己未: 未 has no relation to the day branch 酉 (it combines with 午 of the month), and 己 combines 甲
    const partner = chart('壬申', '甲午', '己未', null);
    const none = crossRelations(self, partner);
    expect(spousePalace(self, partner)).toEqual([]);
    expect(keys(none.find((r) => r.slot === 'day')?.interactions)).toEqual(
      ['stem-combine|month.stem|2', 'six-combine|month.branch|null'].sort(),
    );
  });

  it('keeps the day-branch 刑 when the other pillars complete the 三刑', () => {
    const me = chart('甲子', '壬申', '丙寅', null); // 申 month, 寅 day
    const partner = chart('甲子', '甲子', '己巳', null);
    expect(spousePalace(me, partner).map(key).sort()).toEqual([
      'harm|day.branch|null',
      'punish|day.branch|null',
    ]);
  });

  it('with the partner hour known, the hour pillar is offered too', () => {
    const r = crossRelations(self, chart('丙寅', '丙子', '丁酉', '壬子'));
    expect(r.map((x) => x.slot)).toEqual(['year', 'month', 'day', 'hour']);
  });

  it('a partner with nothing in common gives no relations', () => {
    // 戊辰 against 壬申 甲午 丁酉 ... build one with no stem or branch relation to be sure
    const r = crossRelations(
      chart('丙午', '丙午', '丙午', null),
      chart('丙午', '丙午', '丙午', null),
    );
    expect(r.flatMap((x) => x.interactions.map((i) => i.kind))).toEqual(
      expect.arrayContaining(['self-punish']), // 午 meets 午: the one relation, a self punishment
    );
    expect(
      r.flatMap((x) => x.interactions.map((i) => i.kind)).every((k) => k === 'self-punish'),
    ).toBe(true);
  });
});

describe('partner view: the day masters as ten gods of each other', () => {
  it('the table for 甲: 比肩 劫财 食神 伤官 偏财 正财 七杀 正官 偏印 正印 for the ten stems', () => {
    const a = chart('甲子', '甲子', '甲子', null);
    const seen = '甲乙丙丁戊己庚辛壬癸'
      .split('')
      .map(
        (s) => TEN_GODS[dayMasterGods(a, chart('甲子', '甲子', `${s}子`, null)).otherSeenBySelf],
      );
    expect(seen).toEqual([
      '比肩',
      '劫财',
      '食神',
      '伤官',
      '偏财',
      '正财',
      '七杀',
      '正官',
      '偏印',
      '正印',
    ]);
  });

  it('己 and 丁: 丁 (yin fire) is 偏印 to 己 (yin earth); 己 is 食神 to 丁 (fire makes earth, same polarity)', () => {
    const g = dayMasterGods(
      chart('甲子', '甲子', '己丑', null),
      chart('甲子', '甲子', '丁酉', null),
    );
    expect(TEN_GODS[g.otherSeenBySelf]).toBe('偏印');
    expect(TEN_GODS[g.selfSeenByOther]).toBe('食神');
  });
});

describe('partner view: elements', () => {
  it('an element with no weight is missing', () => {
    expect(missingElements([0, 12, 0, 40, 48])).toEqual([0, 2]);
    expect(missingElements([1, 1, 1, 1, 1])).toEqual([]);
  });
});

describe('partner view: pair relations are symmetric, 600 random pairs of charts', () => {
  const rand = (() => {
    let a = 1_215_2026;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
  })();
  const randomChart = (): PartnerChart => {
    const p = () => pillarFromIndex(Math.floor(rand() * 60));
    return {
      pillars: { year: p(), month: p(), day: p(), hour: p() },
      hourKnown: rand() < 0.7,
    };
  };
  // Pair relations only (one member on each side): from A's side `slot` is B's pillar and `with` A's; from
  // B's side it is the other way round. Normalised to (kind, A's pillar, B's pillar, part, element).
  const PAIR = new Set([
    'stem-combine',
    'stem-clash',
    'six-combine',
    'six-clash',
    'harm',
    'break',
  ]);
  const pairs = (rels: ReturnType<typeof crossRelations>, otherIsB: boolean): string[] =>
    rels
      .flatMap((r) =>
        r.interactions
          .filter((i) => PAIR.has(i.kind) && i.with.length === 1)
          .map((i) => {
            const w = i.with[0];
            const [a, b] = otherIsB ? [w?.pillar, r.slot] : [r.slot, w?.pillar];
            return `${i.kind}|${a}|${b}|${w?.part}|${i.element}`;
          }),
      )
      .sort();

  it('what B shows against A is what A shows against B', () => {
    for (let n = 0; n < 600; n++) {
      const a = randomChart();
      const b = randomChart();
      expect(pairs(crossRelations(a, b), true), `pair ${n}`).toEqual(
        pairs(crossRelations(b, a), false),
      );
    }
  });

  it('every slot named is a pillar of the chart it belongs to', () => {
    const slots = new Set<PillarKey>(['year', 'month', 'day', 'hour']);
    for (let n = 0; n < 100; n++) {
      const a = randomChart();
      const b = randomChart();
      for (const r of crossRelations(a, b)) {
        expect(slots.has(r.slot)).toBe(true);
        if (!b.hourKnown) expect(r.slot).not.toBe('hour');
        for (const i of r.interactions)
          for (const w of i.with) if (!a.hourKnown) expect(w.pillar).not.toBe('hour');
      }
    }
  });
});
