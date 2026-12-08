import { LunarUtil } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import {
  BREAK,
  evaluate,
  HARM,
  MEETING,
  PUNISH_GROUPS,
  type Relation,
  type RelationKind,
  SELF_PUNISH,
  SIX_CLASH,
  SIX_COMBINE,
  STEM_CLASH,
  STEM_COMBINE,
  TRI_COMBINE,
} from '../../src/engine';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const s = (c: string) => STEMS.indexOf(c);
const b = (c: string) => BRANCHES.indexOf(c);

/** Chart from stem/branch characters, year..hour (e.g. 'rel("甲子", "丙午", "戊卯", "庚酉")'). */
function rel(
  pillars: string[],
  params: Record<string, unknown> = {},
  hourKnown = true,
): Relation[] {
  const [y, m, d, h] = pillars.map((p) => ({ stem: s(p.charAt(0)), branch: b(p.charAt(1)) }));
  if (!y || !m || !d || !h) throw new Error('four pillars needed');
  const r = evaluate(
    { pillars: { year: y, month: m, day: d, hour: h }, hourKnown },
    { enabled: ['relations'], params: { relations: params } },
  );
  return (r.results.relations?.value as Relation[] | undefined) ?? [];
}
const of = (list: Relation[], kind: RelationKind) => list.filter((r) => r.kind === kind);
const label = (r: Relation) => r.members.map((m) => `${m.pillar}.${m.part}`).join('+');

describe('relation tables are structurally sound', () => {
  const branchesIn = (pairs: readonly (readonly (number | null)[])[]) =>
    pairs.flatMap((p) => p.slice(0, 2) as number[]).sort((x, y) => x - y);
  const all = Array.from({ length: 12 }, (_, i) => i);
  it('六冲, 六合, 六害, 六破 pair every branch exactly once', () => {
    for (const table of [SIX_CLASH, SIX_COMBINE, HARM, BREAK])
      expect(branchesIn(table)).toEqual(all);
  });
  it('三合 and 三会 partition the twelve branches into four groups of three', () => {
    for (const table of [TRI_COMBINE, MEETING]) {
      const flat = table.flatMap((g) => g.slice(0, 3)).sort((x, y) => x - y);
      expect(flat).toEqual(all);
    }
  });
  it('每个三合局 has its strong branch in the middle and one branch per season-quarter', () => {
    for (const [first, strong, last] of TRI_COMBINE) {
      expect([strong % 3]).toEqual([0]); // 子 卯 午 酉 are the 旺 branches
      expect((strong - first + 12) % 12).toBe(4);
      expect((last - strong + 12) % 12).toBe(4);
    }
  });
  it('stem combinations pair 甲-己 .. 戊-癸 (five apart) and clashes pair stems six apart', () => {
    for (const [a, c] of STEM_COMBINE) expect(c - a).toBe(5);
    for (const [a, c] of STEM_CLASH) expect(c - a).toBe(6);
  });
  it('三刑 groups, self punishments', () => {
    expect(PUNISH_GROUPS.map((g) => g.map((i) => BRANCHES[i]).join(''))).toEqual([
      '寅巳申',
      '丑戌未',
    ]);
    expect(SELF_PUNISH.map((i) => BRANCHES[i]).join('')).toBe('辰午酉亥');
  });
});

describe('tables agree with lunar-typescript', () => {
  const PINYIN: Record<string, number> = {
    jia: 0, yi: 1, bing: 2, ding: 3, wu: 4, ji: 5, geng: 6, xin: 7, ren: 8, gui: 9,
  }; // biome-ignore format: compact
  it('六冲: the partner of each branch', () => {
    SIX_CLASH.forEach(([x, y]) => {
      expect(LunarUtil.CHONG[x]).toBe(BRANCHES[y]);
      expect(LunarUtil.CHONG[y]).toBe(BRANCHES[x]);
    });
  });
  it('天干五合: the partner of each stem', () => {
    STEM_COMBINE.forEach(([x, y]) => {
      expect(LunarUtil.HE_GAN_5[x]).toBe(STEMS[y]);
      expect(LunarUtil.HE_GAN_5[y]).toBe(STEMS[x]);
    });
  });
  it('天干相冲 (the four clashes)', () => {
    const partner = (i: number): number | undefined => {
      const raw = LunarUtil.CHONG_GAN_4[i] ?? '';
      return raw === '' ? undefined : PINYIN[raw.replace(/\{tg\.|\}/g, '')];
    };
    for (let i = 0; i < 10; i++) {
      const ours = STEM_CLASH.find(([x, y]) => x === i || y === i);
      const theirs = partner(i);
      expect(theirs, STEMS[i]).toBe(ours ? (ours[0] === i ? ours[1] : ours[0]) : undefined);
    }
  });
});

describe('detection', () => {
  it('六冲, 破 and 刑 in a 子午卯酉 chart; adjacency is reported', () => {
    const list = rel(['甲子', '丙午', '戊卯', '庚酉']);
    expect(of(list, 'six-clash').map(label)).toEqual([
      'year.branch+month.branch', // 子午 (neighbours)
      'day.branch+hour.branch', // 卯酉 (neighbours)
    ]);
    expect(of(list, 'six-clash').every((r) => r.adjacent)).toBe(true);
    expect(of(list, 'punish').map(label)).toEqual(['year.branch+day.branch']); // 子卯, not neighbours
    expect(of(list, 'punish')[0]?.adjacent).toBe(false);
    expect(of(list, 'break').map(label).sort()).toEqual(
      ['month.branch+day.branch', 'year.branch+hour.branch'].sort(),
    ); // 午卯, 子酉
  });
  it('adjacentOnly drops distant pairs', () => {
    const list = rel(['甲子', '丙午', '戊卯', '庚酉'], { adjacentOnly: true });
    expect(of(list, 'punish')).toHaveLength(0);
    expect(of(list, 'six-clash')).toHaveLength(2);
  });
  it('天干五合 with its element, and 天干相冲', () => {
    const list = rel(['甲子', '己丑', '庚午', '丁酉']);
    expect(of(list, 'stem-combine')).toEqual([
      {
        kind: 'stem-combine',
        members: [
          { pillar: 'year', part: 'stem' },
          { pillar: 'month', part: 'stem' },
        ],
        element: 2,
        adjacent: true,
      },
    ]);
    expect(of(list, 'stem-clash').map(label)).toEqual(['year.stem+day.stem']); // 甲庚
  });
  it('六合 with the transformed element; 午未 carries none (disputed)', () => {
    const list = rel(['甲子', '乙丑', '丙午', '丁未']);
    expect(of(list, 'six-combine').map((r) => [label(r), r.element])).toEqual([
      ['year.branch+month.branch', 2], // 子丑 土
      ['day.branch+hour.branch', null], // 午未
    ]);
  });
  it('三合 needs all three; two with the strong branch are a half-combination (when enabled)', () => {
    const full = rel(['甲申', '乙子', '丙辰', '丁卯']);
    expect(of(full, 'tri-combine').map((r) => [label(r), r.element])).toEqual([
      ['year.branch+month.branch+day.branch', 4], // 申子辰 水
    ]);
    const half = rel(['甲申', '乙子', '丙午', '丁卯']); // 申子 only
    expect(of(half, 'half-combine').map(label)).toEqual(['year.branch+month.branch']);
    expect(
      of(rel(['甲申', '乙子', '丙午', '丁卯'], { half: false }), 'half-combine'),
    ).toHaveLength(0);
    const gong = rel(['甲申', '乙辰', '丙午', '丁卯']); // 申辰 without 子: no half
    expect(of(gong, 'half-combine')).toHaveLength(0);
  });
  it('三会 (all three seasonal branches)', () => {
    const list = rel(['甲寅', '乙卯', '丙辰', '丁亥']);
    expect(of(list, 'meeting').map((r) => [label(r), r.element])).toEqual([
      ['year.branch+month.branch+day.branch', 0], // 寅卯辰 木
    ]);
  });
  it('三刑: a complete 寅巳申 is one triple (no extra pairs); partial groups give pairs', () => {
    const triple = rel(['甲寅', '乙巳', '丙申', '丁亥']);
    expect(of(triple, 'punish').map(label)).toEqual(['year.branch+month.branch+day.branch']);
    const pair = rel(['甲寅', '乙巳', '丙午', '丁亥']);
    expect(of(pair, 'punish').map(label)).toEqual(['year.branch+month.branch']);
    const chou = rel(['甲丑', '乙戌', '丙午', '丁子']);
    expect(of(chou, 'punish').map(label)).toEqual(['year.branch+month.branch']); // 丑戌
  });
  it('自刑 only for 辰 午 酉 亥 appearing twice', () => {
    expect(of(rel(['甲午', '乙午', '丙子', '丁丑']), 'self-punish')).toHaveLength(1);
    expect(of(rel(['甲子', '乙子', '丙寅', '丁卯']), 'self-punish')).toHaveLength(0);
  });
  it('六害 (子未) and an unknown hour ignores the hour pillar', () => {
    expect(of(rel(['甲子', '乙未', '丙寅', '丁卯']), 'harm').map(label)).toEqual([
      'year.branch+month.branch',
    ]);
    const noHour = rel(['甲子', '乙丑', '丙寅', '丁丑'], {}, false); // the second 丑 would harm nothing; 子丑 combine only
    expect(of(noHour, 'six-combine')).toHaveLength(1);
  });
});
