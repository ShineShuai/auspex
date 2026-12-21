import type { RelationKind } from '../engine';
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

const NAYIN_EN = [
  'Metal in the sea',
  'Fire in the furnace',
  'Great forest wood',
  'Roadside earth',
  'Sword-edge metal',
  'Mountain-top fire',
  'Stream water',
  'City-wall earth',
  'White-wax metal',
  'Willow wood',
  'Spring water',
  'Roof-tile earth',
  'Thunderbolt fire',
  'Pine and cypress wood',
  'Long-flowing water',
  'Metal in the sand',
  'Foothill fire',
  'Plain wood',
  'Wall earth',
  'Gold-foil metal',
  'Lamp fire',
  'Heavenly river water',
  'Great post-station earth',
  'Hairpin metal',
  'Mulberry wood',
  'Great stream water',
  'Earth in the sand',
  'Fire in the heavens',
  'Pomegranate wood',
  'Great sea water',
] as const;
const STAGE_EN = [
  'Growth',
  'Bath',
  'Crown',
  'Office',
  'Peak',
  'Decline',
  'Illness',
  'Death',
  'Tomb',
  'Extinction',
  'Embryo',
  'Nurture',
] as const;
export const nayinEnglish = (i: number): string => NAYIN_EN[i] ?? '';
export const stageEnglish = (i: number): string => STAGE_EN[i] ?? '';
export const pillarName = (lang: Lang, k: PillarKey): string =>
  lang === 'zh' ? PILLAR_ZH[k] : PILLAR_EN[k];
export const pillarInitial = (lang: Lang, k: PillarKey): string =>
  lang === 'zh' ? PILLAR_ZH[k] : PILLAR_EN[k].charAt(0);

const BAND_ZH = ['极弱', '偏弱', '中和', '偏强', '极强'] as const;
const BAND_EN = ['Very weak', 'Weak', 'Balanced', 'Strong', 'Very strong'] as const;
export const bandName = (lang: Lang, i: number): string =>
  (lang === 'zh' ? BAND_ZH[i] : BAND_EN[i]) ?? '';

const RELATION_ZH: Record<RelationKind, string> = {
  'stem-combine': '天干五合',
  'stem-clash': '天干相冲',
  'six-combine': '地支六合',
  'six-clash': '地支六冲',
  harm: '六害',
  break: '六破',
  punish: '刑',
  'self-punish': '自刑',
  'tri-combine': '三合',
  'half-combine': '半合',
  meeting: '三会',
};
const RELATION_EN: Record<RelationKind, string> = {
  'stem-combine': 'Stem combination (五合)',
  'stem-clash': 'Stem clash',
  'six-combine': 'Branch combination (六合)',
  'six-clash': 'Branch clash (六冲)',
  harm: 'Harm (六害)',
  break: 'Break (六破)',
  punish: 'Punishment (刑)',
  'self-punish': 'Self-punishment (自刑)',
  'tri-combine': 'Triple combination (三合)',
  'half-combine': 'Half combination (半合)',
  meeting: 'Seasonal meeting (三会)',
};
export const relationKindName = (lang: Lang, kind: RelationKind): string =>
  lang === 'zh' ? RELATION_ZH[kind] : RELATION_EN[kind];

/** "Year stem" / "年干" for a relation member. */
export const memberName = (lang: Lang, pillar: PillarKey, part: 'stem' | 'branch'): string =>
  lang === 'zh'
    ? `${PILLAR_ZH[pillar]}${part === 'stem' ? '干' : '支'}`
    : `${PILLAR_EN[pillar]} ${part}`;
