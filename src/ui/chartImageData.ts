import { BRANCH_ELEMENT, branchChar, stemChar, stemElement } from '../engine/ganzhi';
import type { FuyiValue, StrengthValue, TallyValue } from '../engine/modules';
import { fmt, type Lang, t } from '../i18n';
import { bandName, elementName, pillarName } from '../i18n/glossary';
import type { CardContext } from './cards';
import type { ChartImage } from './chartImage';
import type { BirthInput } from './chartState';

/** What the picture shows, in the page's language. `birth` null keeps the date out of it. */
export function chartImageData(
  L: Lang,
  { a, val }: Pick<CardContext, 'a' | 'val'>,
  birth: Pick<BirthInput, 'date' | 'time' | 'hourKnown' | 'calendar'> | null,
): ChartImage {
  const tally = val<TallyValue>('tally');
  const strength = val<StrengthValue>('strength');
  const fuyi = val<FuyiValue>('fuyi');
  const total = tally?.weighted.reduce((x, y) => x + y, 0) || 1;
  const names = (elements: number[]) => elements.map((e) => elementName(L, e)).join(' · ');
  return {
    title: t(L, 'chartTitle'),
    subtitle: birth
      ? [birth.date, birth.hourKnown && birth.time, birth.calendar === 'lunar' && t(L, 'calLunar')]
          .filter(Boolean)
          .join(' ')
      : '',
    pillars: (['year', 'month', 'day', 'hour'] as const).map((key) => {
      const p = key === 'hour' && !a.hourKnown ? null : a.result.pillars[key];
      return {
        label: pillarName(L, key),
        stem: p && { char: stemChar(p.stem), element: stemElement(p.stem) },
        branch: p && { char: branchChar(p.branch), element: BRANCH_ELEMENT[p.branch] ?? 0 },
      };
    }),
    elements: (tally?.weighted ?? []).map((w, e) => ({
      name: elementName(L, e),
      share: w / total,
    })),
    lines: [
      strength &&
        `${t(L, 'strengthTitle')} · ${fmt(t(L, 'strengthScore'), {
          n: strength.score.toFixed(1),
          band: bandName(L, strength.band),
        })}`,
      fuyi && `${t(L, 'usefulUseful')}: ${names(fuyi.useful)}`,
      fuyi && `${t(L, 'usefulAvoid')}: ${names(fuyi.avoid)}`,
    ].filter((line): line is string => !!line),
  };
}
