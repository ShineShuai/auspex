/**
 * The 吉凶 of a character's meaning (data/chars-luck.json). 凶 is that data's 凶 plus the built-in
 * avoid-list of the taboo module (data/chars-taboo.json), and wins over 吉.
 */
import luck from '../../../data/chars-luck.json';
import taboo from '../../../data/chars-taboo.json';

/** `any`: no filter; `ji`: 吉 only; `notXiong`: everything but 凶. */
export type LuckFilter = 'any' | 'ji' | 'notXiong';

export interface LuckStats {
  total: number;
  ji: number;
  xiong: number;
  /** Characters that no source has data for. */
  unrated: number;
}

const JI = new Set(luck.ji);
const XIONG = new Set(luck.xiong);
const UNRATED = new Set(luck.unrated);

export const isXiong = (ch: string): boolean => XIONG.has(ch) || ch in taboo.chars;

export const isJi = (ch: string): boolean => JI.has(ch) && !isXiong(ch);

export function passesLuck(ch: string, filter: LuckFilter): boolean {
  if (filter === 'ji') return isJi(ch);
  return filter === 'any' || !isXiong(ch);
}

/** Counts for standard characters: the data holds no others. */
export function luckStats(chars: readonly string[]): LuckStats {
  const count = (test: (ch: string) => boolean): number => chars.filter(test).length;
  return {
    total: chars.length,
    ji: count(isJi),
    xiong: count(isXiong),
    unrated: count((ch) => UNRATED.has(ch)),
  };
}
