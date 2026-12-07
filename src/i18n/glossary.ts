import type { PillarKey } from '../engine/sensitivity';
import type { Lang } from './index';

const ELEMENT_ZH = ['木', '火', '土', '金', '水'] as const;
const ELEMENT_EN = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'] as const;
const TEN_GOD_EN = [
  'Friend',
  'Rob Wealth',
  'Eating God',
  'Hurting Officer',
  'Indirect Wealth',
  'Direct Wealth',
  'Seven Killings',
  'Direct Officer',
  'Indirect Resource',
  'Direct Resource',
] as const;
const PILLAR_ZH: Record<PillarKey, string> = { year: '年', month: '月', day: '日', hour: '时' };
const PILLAR_EN: Record<PillarKey, string> = {
  year: 'Year',
  month: 'Month',
  day: 'Day',
  hour: 'Hour',
};

export const elementName = (lang: Lang, i: number): string =>
  (lang === 'zh' ? ELEMENT_ZH[i] : ELEMENT_EN[i]) ?? '';
export const tenGodEnglish = (i: number): string => TEN_GOD_EN[i] ?? '';
export const pillarName = (lang: Lang, k: PillarKey): string =>
  lang === 'zh' ? PILLAR_ZH[k] : PILLAR_EN[k];
export const pillarInitial = (lang: Lang, k: PillarKey): string =>
  lang === 'zh' ? PILLAR_ZH[k] : PILLAR_EN[k].charAt(0);

const BAND_ZH = ['极弱', '偏弱', '中和', '偏强', '极强'] as const;
const BAND_EN = ['Very weak', 'Weak', 'Balanced', 'Strong', 'Very strong'] as const;
export const bandName = (lang: Lang, i: number): string =>
  (lang === 'zh' ? BAND_ZH[i] : BAND_EN[i]) ?? '';
