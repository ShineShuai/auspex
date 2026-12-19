import type { Step } from '../../engine/receipt';
import { fmt, type Lang, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number => (typeof v === 'number' ? v : Number.NaN);
const rec = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
const f1 = (v: unknown): string => num(v).toFixed(1);

/** The receipt line of a name-module step, in the page language. */
export function explainNameStep(lang: Lang, step: Step): string {
  const i = step.in;
  const o = rec(step.out);
  const elements = (v: unknown, none: string): string => {
    const list = arr(v).map((e) => elementName(lang, num(e)));
    return list.length > 0 ? list.join(lang === 'zh' ? '、' : ', ') : none;
  };
  const none = t(lang, 'nameNoneWord');
  switch (step.rule) {
    case 'element-fit-useful':
      return fmt(t(lang, 'nameExplainElementFitUseful'), {
        chars: arr(i.chars).join(''),
        elements: elements(i.elements, none),
        useful: elements(i.useful, none),
        needs: elements(i.needs, none),
        avoid: elements(i.avoid, none),
        points: arr(o.points).join('/'),
        score: f1(o.score),
      });
    case 'element-fit-coverage': {
      const w = rec(o.weights);
      const names = [0, 1, 2, 3, 4].map((e) => elementName(lang, e)).join('/');
      return fmt(t(lang, 'nameExplainElementFitCoverage'), {
        chars: arr(i.chars).join(''),
        elements: elements(i.elements, none),
        names,
        weights: arr(w.total)
          .map((x) => num(x).toFixed(2))
          .join('/'),
        units: arr(o.units)
          .map((x) => num(x).toFixed(1))
          .join('/'),
        value: num(o.value).toFixed(2),
        lo: num(o.lo).toFixed(2),
        hi: num(o.hi).toFixed(2),
        score: f1(o.score),
      });
    }
    case 'element-fit-balance':
      return fmt(t(lang, 'nameExplainElementFitBalance'), {
        tally: arr(i.tally).map(f1).join('/'),
        chars: arr(i.chars).join(''),
        elements: elements(i.elements, none),
        before: f1(o.before),
        after: f1(o.after),
      });
    case 'yinlv-rules':
      return fmt(t(lang, 'nameExplainYinlv'), {
        syllables: arr(i.syllables).join(' '),
        variety: num(o.variety),
        alternation: num(o.alternation),
        homophone: num(o.homophone),
        score: f1(o.score),
      });
    case 'taboo-list':
      return fmt(t(lang, 'nameExplainTaboo'), {
        given: arr(i.given).join(''),
        warnings: num(o.warnings),
        vetoes: num(o.vetoes),
        score: f1(o.score),
      });
    case 'wuge-kumasaki': {
      const g = rec(o.grades);
      return fmt(t(lang, 'nameExplainWuge'), {
        surname: arr(i.surname).join('+'),
        given: arr(i.given).join('+'),
        grids: `${num(o.tian)}/${num(o.ren)}/${num(o.di)}/${num(o.wai)}/${num(o.zong)}`,
        grades: `${String(g.ren)}/${String(g.di)}/${String(g.zong)}/${String(g.wai)}`,
        sancai: typeof o.sancai === 'string' ? o.sancai : '-',
        score: f1(o.score),
      });
    }
    default:
      return step.id;
  }
}
