import taboo from '../../../../data/chars-taboo.json';
import { defineScoreModule } from '../registry';
import { step } from '../step';
import { avoidedBy } from '../terms';
import type { Flag, NameChar, NameContext } from '../types';

export interface TabooParams {
  /** Check the built-in avoid-list (data/chars-taboo.json). */
  builtin: boolean;
}

const BUILTIN: Record<string, string> = taboo.chars;
const WARN_PENALTY = 25;
const VETO_PENALTY = 60;

/** The avoid-list entry a character meets: itself, or the sound of any reading (better safe). */
const avoided = (
  list: Pick<NameContext, 'avoid' | 'keep'>,
  { ch, record }: NameChar,
): string | undefined => avoidedBy(list, ch, record ? (record.readings ?? [record.pinyin]) : []);

/**
 * 避讳字: characters to keep out of the given name. Built-in meaning-based list (a warning each)
 * and the user's own avoid-list (an elder's name: a veto each). Always computable.
 */
export const tabooModule = defineScoreModule<TabooParams>({
  id: 'taboo',
  needs: [],
  role: 'defect',
  defaultWeight: 10,
  params: { builtin: { type: 'boolean', default: true } },
  traits(c, ctx, p) {
    if (avoided(ctx, c)) return { own: 'avoid' };
    return { own: p.builtin && BUILTIN[c.ch] ? 'listed' : '' };
  },
  score(ctx, p) {
    const flags: Flag[] = [];
    let warn = 0;
    let veto = 0;
    ctx.chars.forEach((c, index) => {
      if (c.role !== 'given') return;
      const term = avoided(ctx, c);
      if (term) {
        flags.push({
          ...(term === c.ch
            ? { id: 'avoid-char', data: { ch: c.ch } }
            : { id: 'avoid-sound', data: { ch: c.ch, sound: term } }),
          severity: 'veto',
          chars: [index],
        });
        veto += VETO_PENALTY;
      } else if (p.builtin) {
        const category = BUILTIN[c.ch];
        if (category) {
          flags.push({
            id: 'taboo-char',
            severity: 'warn',
            chars: [index],
            data: { ch: c.ch, category },
          });
          warn += WARN_PENALTY;
        }
      }
    });
    const score = Math.max(0, 100 - warn - veto);
    return {
      score,
      parts: [
        { id: 'builtin', score: 100 - warn },
        { id: 'avoid', score: 100 - veto },
      ],
      flags,
      trace: [
        step(
          'name.taboo',
          'taboo-list',
          {
            builtin: p.builtin,
            given: ctx.chars.filter((c) => c.role === 'given').map((c) => c.ch),
            avoid: ctx.avoid,
            ...(ctx.keep?.length && { keep: [...ctx.keep] }),
          },
          { warnings: warn / WARN_PENALTY, vetoes: veto / VETO_PENALTY, score },
        ),
      ],
    };
  },
});
