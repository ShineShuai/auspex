import { stemElement } from './ganzhi';

/** Hidden stems (藏干) of each branch, main qi first. Standard table; variants come later. */
export const HIDDEN_STEMS: readonly (readonly number[])[] = [
  [9], // 子 癸
  [5, 9, 7], // 丑 己癸辛
  [0, 2, 4], // 寅 甲丙戊
  [1], // 卯 乙
  [4, 1, 9], // 辰 戊乙癸
  [2, 6, 4], // 巳 丙庚戊
  [3, 5], // 午 丁己
  [5, 3, 1], // 未 己丁乙
  [6, 8, 4], // 申 庚壬戊
  [7], // 酉 辛
  [4, 7, 3], // 戌 戊辛丁
  [8, 0], // 亥 壬甲
];

export const TEN_GODS = [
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
] as const;

/** Index into {@link TEN_GODS} of `stem` seen from day master `dm`. */
export function tenGodIndex(dm: number, stem: number): number {
  // 0 same element, 1 dm produces it, 2 dm controls it, 3 it controls dm, 4 it produces dm
  const relation = (stemElement(stem) - stemElement(dm) + 5) % 5;
  const samePolarity = dm % 2 === stem % 2;
  return relation * 2 + (samePolarity ? 0 : 1);
}

/** Share of a branch's qi carried by each hidden stem, by number of hidden stems (provisional). */
export const HIDDEN_WEIGHTS: readonly (readonly number[])[] = [[1], [0.7, 0.3], [0.6, 0.3, 0.1]];
