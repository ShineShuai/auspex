import { LunarUtil, Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { BRANCHES, STEMS } from '../../src/engine/ganzhi';
import {
  type ExtrasValue,
  extrasModule,
  NAYIN_ZH,
  nayinOf,
  STAGES_ZH,
  stageOf,
  voidBranches,
} from '../../src/engine/modules/extras';
import { computePillars, type Pillars } from '../../src/engine/pillars';
import { jieAt } from '../../src/engine/time/terms';

// Independent oracle: lunar-typescript (6tail): 纳音, 旬空, 十二长生 (地势), 胎元, 命宫.
const H = 3_600_000;
const sixty = (): [number, number][] =>
  Array.from({ length: 60 }, (_, n) => [n % 10, n % 12] as [number, number]);
const gz = (p: { stem: number; branch: number }): string =>
  STEMS.charAt(p.stem) + BRANCHES.charAt(p.branch);

function oracle(utcMs: number) {
  const d = new Date(utcMs + 8 * H);
  const s = Solar.fromYmdHms(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  );
  const ec = s.getLunar().getEightChar();
  ec.setSect(1); // the day changes at 23:00
  return ec;
}

function ours(utcMs: number, earth: 'fire' | 'water' = 'fire', hourKnown = true) {
  const pillars: Pillars = computePillars(
    { utcMs, lon: 120, civilOffsetMs: 8 * H },
    { solar: 'civil', rollover: '23' },
  ).pillars;
  const out = extrasModule.run({ pillars, hourKnown } as never, { earth });
  if (!out) throw new Error('no output');
  return { pillars, value: out.value as ExtrasValue, trace: out.trace };
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('纳音 and 旬空 of the sixty pillars', () => {
  it('names every pillar as lunar-typescript does', () => {
    for (const [stem, branch] of sixty()) {
      const name = gz({ stem, branch });
      expect(NAYIN_ZH[nayinOf({ stem, branch })], name).toBe(LunarUtil.NAYIN[name]);
    }
  });

  it('puts two pillars of a pair in one 纳音 and the pairs in order', () => {
    expect(NAYIN_ZH).toHaveLength(30);
    expect(nayinOf({ stem: 0, branch: 0 })).toBe(0); // 甲子 海中金
    expect(nayinOf({ stem: 1, branch: 1 })).toBe(0); // 乙丑
    expect(nayinOf({ stem: 9, branch: 11 })).toBe(29); // 癸亥 大海水
  });

  it('gives the two void branches of every 旬 like lunar-typescript', () => {
    for (const [stem, branch] of sixty()) {
      const xun = LunarUtil.getXunKong(gz({ stem, branch }));
      const [a, b] = voidBranches({ stem, branch });
      expect(BRANCHES.charAt(a) + BRANCHES.charAt(b), gz({ stem, branch })).toBe(xun);
    }
  });
});

describe('十二长生', () => {
  const NAMES = LunarUtil.CHANG_SHENG;
  const own = (stem: number, branch: number) => {
    const offset = LunarUtil.CHANG_SHENG_OFFSET[STEMS.charAt(stem)] ?? 0;
    const i = (offset + (stem % 2 === 0 ? branch : -branch) + 24) % 12;
    return NAMES[i];
  };

  it('agrees with lunar-typescript for every stem in every branch', () => {
    for (let stem = 0; stem < 10; stem++) {
      for (let branch = 0; branch < 12; branch++) {
        expect(
          STAGES_ZH[stageOf(stem, branch)],
          `${STEMS.charAt(stem)}${BRANCHES.charAt(branch)}`,
        ).toBe(own(stem, branch));
      }
    }
  });

  it('starts every stem at the branch where it is born, forward for yang and backward for yin', () => {
    const born = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
    for (let stem = 0; stem < 10; stem++) {
      expect(stageOf(stem, born[stem] ?? 0), STEMS.charAt(stem)).toBe(0);
      const step = stem % 2 === 0 ? 1 : -1;
      expect(stageOf(stem, ((born[stem] ?? 0) + step + 12) % 12), STEMS.charAt(stem)).toBe(1);
    }
  });

  it('lets 戊 and 己 follow 壬 and 癸 in the 水土同宫 reading, and changes nothing else', () => {
    for (let branch = 0; branch < 12; branch++) {
      expect(stageOf(4, branch, 'water')).toBe(stageOf(8, branch));
      expect(stageOf(5, branch, 'water')).toBe(stageOf(9, branch));
      for (const stem of [0, 1, 2, 3, 6, 7, 8, 9]) {
        expect(stageOf(stem, branch, 'water')).toBe(stageOf(stem, branch, 'fire'));
      }
    }
    expect(stageOf(4, 2, 'fire')).toBe(0); // 戊 is born in 寅 ...
    expect(stageOf(4, 8, 'water')).toBe(0); // ... or in 申
  });
});

describe('the module on real charts, against lunar-typescript', () => {
  it('agrees on 纳音, 旬空, 星运, 自坐, 胎元 and 命宫 for 2500 random instants 1900-2100', () => {
    const rand = mulberry32(20261221);
    const lo = Date.UTC(1900, 0, 2);
    const hi = Date.UTC(2100, 11, 30);
    const key = ['year', 'month', 'day', 'hour'] as const;
    let compared = 0;
    while (compared < 2500) {
      const utcMs = Math.floor(lo + rand() * (hi - lo));
      const j = jieAt(utcMs / 1000);
      if (utcMs / 1000 - j.start < 60 || j.end - utcMs / 1000 < 60) continue;
      const ec = oracle(utcMs);
      const { pillars, value } = ours(utcMs);
      const at = new Date(utcMs).toISOString();
      const nayin = [ec.getYearNaYin(), ec.getMonthNaYin(), ec.getDayNaYin(), ec.getTimeNaYin()];
      const kong = [
        ec.getYearXunKong(),
        ec.getMonthXunKong(),
        ec.getDayXunKong(),
        ec.getTimeXunKong(),
      ];
      const star = [ec.getYearDiShi(), ec.getMonthDiShi(), ec.getDayDiShi(), ec.getTimeDiShi()];
      for (let i = 0; i < 4; i++) {
        const p = value.pillars[i];
        const k = pillars[key[i] ?? 'year'];
        expect(p, at).not.toBeNull();
        expect(NAYIN_ZH[p?.nayin ?? 0], `${at} nayin ${i}`).toBe(nayin[i]);
        expect(
          BRANCHES.charAt(p?.void[0] ?? 0) + BRANCHES.charAt(p?.void[1] ?? 0),
          `${at} void ${i}`,
        ).toBe(kong[i]);
        expect(STAGES_ZH[p?.starStage ?? 0], `${at} star ${i}`).toBe(star[i]);
        const offset = LunarUtil.CHANG_SHENG_OFFSET[STEMS.charAt(k.stem)] ?? 0;
        const ownIndex = (offset + (k.stem % 2 === 0 ? k.branch : -k.branch) + 24) % 12;
        expect(STAGES_ZH[p?.ownStage ?? 0], `${at} own ${i}`).toBe(
          LunarUtil.CHANG_SHENG[ownIndex],
        );
      }
      expect(gz(value.taiyuan), `${at} 胎元`).toBe(ec.getTaiYuan());
      expect(gz(value.minggong ?? { stem: 0, branch: 0 }), `${at} 命宫`).toBe(ec.getMingGong());
      compared++;
    }
    expect(compared).toBe(2500);
  });

  it('marks the pillars whose branch is void in the day or the year 旬', () => {
    // 2026-12-01 12:00: 丙午 己亥 己酉 庚午. The day 己酉 is in the 甲辰 旬 (寅卯 void): no pillar. The year 丙午 is in
    // the 甲辰 旬?? no: 丙午 is in the 甲辰 旬 (午 is its 3rd), so 寅卯 are void as well.
    const { value } = ours(Date.UTC(2026, 11, 1, 4, 0, 0));
    expect(value.voidIn).toEqual({ day: [], year: [] });
    // 2026-12-09 12:00 is 丁卯: the pillars are checked against the oracle's own lists
    for (const utcMs of [
      Date.UTC(2026, 11, 9, 4),
      Date.UTC(1999, 4, 17, 4),
      Date.UTC(1984, 1, 9, 4),
    ]) {
      const ec = oracle(utcMs);
      const { value: v } = ours(utcMs);
      const branches = [ec.getYearZhi(), ec.getMonthZhi(), ec.getDayZhi(), ec.getTimeZhi()];
      const expectHits = (void_: string, self: number) =>
        branches.flatMap((b, i) => (i !== self && void_.includes(b) ? [i] : []));
      expect(v.voidIn.day, new Date(utcMs).toISOString()).toEqual(
        expectHits(ec.getDayXunKong(), 2),
      );
      expect(v.voidIn.year, new Date(utcMs).toISOString()).toEqual(
        expectHits(ec.getYearXunKong(), 0),
      );
    }
  });

  it('shows the default chart as the classics do', () => {
    const { value } = ours(Date.UTC(2026, 11, 1, 4, 0, 0)); // 丙午 己亥 己酉 庚午
    expect(value.pillars.map((p) => NAYIN_ZH[p?.nayin ?? 0])).toEqual([
      '天河水',
      '平地木',
      '大驿土',
      '路旁土',
    ]);
    expect(value.pillars.map((p) => STAGES_ZH[p?.starStage ?? 0])).toEqual([
      '临官',
      '胎',
      '长生',
      '临官',
    ]); // 己 in 午, 亥, 酉, 午
    expect(gz(value.taiyuan)).toBe('庚寅');
    expect(gz(value.minggong ?? { stem: 0, branch: 0 })).toBe('庚子');
  });

  it('leaves out the hour and the 命宫 while the hour is unknown', () => {
    const { value } = ours(Date.UTC(2026, 11, 1, 4, 0, 0), 'fire', false);
    expect(value.pillars[3]).toBeNull();
    expect(value.minggong).toBeNull();
    expect(value.pillars.slice(0, 3).every((p) => p !== null)).toBe(true);
    expect(value.voidIn.day.concat(value.voidIn.year)).not.toContain(3);
    expect(gz(value.taiyuan)).toBe('庚寅'); // 胎元 needs no hour
  });

  it('changes only the stages of 戊 and 己 when the earth follows water', () => {
    const utcMs = Date.UTC(2026, 11, 1, 4, 0, 0); // the day master is 己
    const a = ours(utcMs, 'fire').value;
    const b = ours(utcMs, 'water').value;
    expect(b.pillars.map((p) => p?.nayin)).toEqual(a.pillars.map((p) => p?.nayin));
    expect(b.pillars.map((p) => p?.starStage)).not.toEqual(a.pillars.map((p) => p?.starStage));
    expect(b.taiyuan).toEqual(a.taiyuan);
    expect(b.earth).toBe('water');
  });
});
