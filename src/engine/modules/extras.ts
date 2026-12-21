import type { Pillar } from '../ganzhi';
import { defineModule } from './registry';

// Stems 0 甲 .. 9 癸; branches 0 子 .. 11 亥; elements 0 wood, 1 fire, 2 earth, 3 metal, 4 water.

/** 纳音 of the 30 pairs of the sixty-cycle, in order (甲子乙丑 first). The element is the last character. */
export const NAYIN_ZH = [
  '海中金',
  '炉中火',
  '大林木',
  '路旁土',
  '剑锋金',
  '山头火',
  '涧下水',
  '城头土',
  '白蜡金',
  '杨柳木',
  '泉中水',
  '屋上土',
  '霹雳火',
  '松柏木',
  '长流水',
  '沙中金',
  '山下火',
  '平地木',
  '壁上土',
  '金箔金',
  '覆灯火',
  '天河水',
  '大驿土',
  '钗钏金',
  '桑柘木',
  '大溪水',
  '沙中土',
  '天上火',
  '石榴木',
  '大海水',
] as const;
const NAYIN_ELEMENT: Record<string, number> = { 木: 0, 火: 1, 土: 2, 金: 3, 水: 4 };

/** 十二长生, in order: the stage of a stem in the branch where it is born is 0. */
export const STAGES_ZH = [
  '长生',
  '沐浴',
  '冠带',
  '临官',
  '帝旺',
  '衰',
  '病',
  '死',
  '墓',
  '绝',
  '胎',
  '养',
] as const;

/**
 * The branch where each stem is born (长生), stems 甲 乙 丙 丁 戊 己 庚 辛 壬 癸. A yang stem runs forward
 * through the branches from there, a yin stem backward (阴阳顺逆). 戊 and 己 follow 丙 and 丁 (火土同宫,
 * the usual rule) or, when `earth` is `water`, 壬 and 癸 (水土同宫).
 */
const BORN_BRANCH = {
  fire: [11, 6, 2, 9, 2, 9, 5, 0, 8, 3],
  water: [11, 6, 2, 9, 8, 3, 5, 0, 8, 3],
} as const;

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

/** The stage (index into STAGES_ZH) of a stem in a branch. */
export function stageOf(stem: number, branch: number, earth: 'fire' | 'water' = 'fire'): number {
  const born = BORN_BRANCH[earth][stem] ?? 0;
  return stem % 2 === 0 ? mod12(branch - born) : mod12(born - branch);
}

/** The two branches that are void (空亡) in the ten-day group (旬) of a pillar. */
export function voidBranches(p: Pillar): [number, number] {
  const first = mod12(p.branch - p.stem); // the branch of the 甲 that opens the 旬
  return [mod12(first + 10), mod12(first + 11)];
}

/** Index 0..29 into NAYIN_ZH. */
export function nayinOf(p: Pillar): number {
  for (let n = 0; n < 60; n++)
    if (n % 10 === p.stem && n % 12 === p.branch) return Math.floor(n / 2);
  return 0;
}

export const nayinElement = (index: number): number =>
  NAYIN_ELEMENT[NAYIN_ZH[index]?.slice(-1) ?? ''] ?? 0;

export interface ExtrasPillar {
  /** Index into NAYIN_ZH, and its element. */
  nayin: number;
  element: number;
  /** The two void branches of this pillar's 旬. */
  void: [number, number];
  /** The day master in this pillar's branch (星运), and this pillar's own stem in its branch (自坐). */
  starStage: number;
  ownStage: number;
}

export interface ExtrasValue {
  /** Year, month, day, hour; the hour is null while the hour is unknown. */
  pillars: (ExtrasPillar | null)[];
  /** Pillars (0 year .. 3 hour) whose branch is void in the day pillar's 旬, and in the year pillar's. */
  voidIn: { day: number[]; year: number[] };
  /** 胎元: the month stem one on, the month branch three on. */
  taiyuan: Pillar;
  /** 命宫; null while the hour is unknown. */
  minggong: Pillar | null;
  earth: 'fire' | 'water';
}

/** 命宫: with 寅 = 1 .. 丑 = 12 for the month branch and the hour branch, 14 - (month + hour) (26 - ... above 14). */
function minggong(year: Pillar, month: Pillar, hour: Pillar): Pillar {
  const num = (branch: number): number => mod12(branch - 2) + 1;
  const sum = num(month.branch) + num(hour.branch);
  const n = (sum >= 14 ? 26 : 14) - sum; // 1..12, 寅 = 1
  // the stem of the 寅 month of that year (五虎遁), counted on to the branch
  const stem = ((((year.stem + 1) * 2 + n - 1) % 10) + 10) % 10;
  return { stem, branch: mod12(n + 1) };
}

export const extrasModule = defineModule<{ earth: 'fire' | 'water' }, ExtrasValue>({
  id: 'extras',
  kind: 'analysis',
  deps: [],
  params: { earth: { type: 'enum', options: ['fire', 'water'], default: 'fire' } },
  run(ctx, { earth }) {
    const { year, month, day, hour } = ctx.pillars;
    const all = ctx.hourKnown ? [year, month, day, hour] : [year, month, day, null];
    const pillars = all.map((p) => {
      if (!p) return null;
      const n = nayinOf(p);
      return {
        nayin: n,
        element: nayinElement(n),
        void: voidBranches(p),
        starStage: stageOf(day.stem, p.branch, earth),
        ownStage: stageOf(p.stem, p.branch, earth),
      };
    });
    const hits = (of: Pillar, self: number): number[] => {
      const v = voidBranches(of);
      return all.flatMap((p, i) => (p && i !== self && v.includes(p.branch) ? [i] : []));
    };
    const taiyuan = { stem: (month.stem + 1) % 10, branch: (month.branch + 3) % 12 };
    const mg = ctx.hourKnown ? minggong(year, month, hour) : null;
    return {
      value: {
        pillars,
        voidIn: { day: hits(day, 2), year: hits(year, 0) },
        taiyuan,
        minggong: mg,
        earth,
      },
      trace: [
        {
          id: 'extras',
          rule: `extras-${earth}`,
          in: { dayStem: day.stem, monthStem: month.stem, monthBranch: month.branch },
          out: {
            nayin: pillars.map((p) => p?.nayin ?? -1),
            taiyuan: [taiyuan.stem, taiyuan.branch],
            minggong: mg ? [mg.stem, mg.branch] : [],
          },
        },
      ],
    };
  },
});
