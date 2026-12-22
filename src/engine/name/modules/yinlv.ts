import { parsePinyin } from '../pinyin';
import { defineScoreModule } from '../registry';
import { step } from '../step';

export interface YinlvParams {
  /** Penalize a name whose syllables all share one tone, or three third tones in a row. */
  variety: boolean;
  /** Penalize neighbouring syllables of the same tone class (level 1-2 against oblique 3-4). */
  alternation: boolean;
  /** Penalize neighbouring characters with the same syllable. */
  homophone: boolean;
}

const SAME_TONE = 30;
const THIRD_RUN = 20;
const SAME_CLASS = 10;
const SAME_SYLLABLE = 20;
const SAME_SYLLABLE_AND_TONE = 30;

/**
 * 音律: how the full name reads aloud, by simple rules over the tones and syllables. Starts at 100
 * and subtracts the penalties above; the rules are conventions, not a phonological model.
 */
export const yinlvModule = defineScoreModule<YinlvParams>({
  id: 'yinlv',
  needs: ['chars'],
  role: 'defect',
  defaultWeight: 15,
  params: {
    variety: { type: 'boolean', default: true },
    alternation: { type: 'boolean', default: true },
    homophone: { type: 'boolean', default: true },
  },
  traits(c, ctx, p) {
    const syllable = parsePinyin(c.record?.pinyin ?? '');
    if (!syllable) return { own: '?' };
    // the syllable itself matters only against a neighbour: the surname's last one, or the other given one
    const last = parsePinyin(ctx.chars.at(-1)?.record?.pinyin ?? '');
    const echo = p.homophone && syllable.base === last?.base ? '=' : '';
    return { own: `${syllable.tone}${echo}`, ...(p.homophone && { link: syllable.base }) };
  },
  score(ctx, p) {
    const syl = ctx.chars.map((c) => parsePinyin(c.record?.pinyin ?? ''));
    if (syl.some((s) => s === null)) return null;
    const s = syl as NonNullable<(typeof syl)[number]>[];
    const tones = s.map((x) => x.tone);

    let variety = 0;
    if (p.variety) {
      if (tones.length >= 2 && tones.every((t) => t === tones[0])) variety += SAME_TONE;
      for (let i = 0; i + 2 < tones.length; i++) {
        if (tones[i] === 3 && tones[i + 1] === 3 && tones[i + 2] === 3) {
          variety += THIRD_RUN;
          break;
        }
      }
    }
    let alternation = 0;
    if (p.alternation) {
      const cls = (t: number): 'level' | 'oblique' | null =>
        t === 5 ? null : t <= 2 ? 'level' : 'oblique';
      for (let i = 0; i + 1 < tones.length; i++) {
        const a = cls(tones[i] ?? 5);
        const b = cls(tones[i + 1] ?? 5);
        if (a !== null && a === b) alternation += SAME_CLASS;
      }
    }
    let homophone = 0;
    if (p.homophone) {
      for (let i = 0; i + 1 < s.length; i++) {
        const a = s[i];
        const b = s[i + 1];
        if (a && b && a.base === b.base) {
          homophone += a.tone === b.tone ? SAME_SYLLABLE_AND_TONE : SAME_SYLLABLE;
        }
      }
    }
    const penalty = variety + alternation + homophone;
    const score = Math.max(0, 100 - penalty);
    return {
      score,
      parts: [
        { id: 'variety', score: 100 - variety },
        { id: 'alternation', score: 100 - alternation },
        { id: 'homophone', score: 100 - homophone },
      ],
      flags: [],
      trace: [
        step(
          'name.yinlv',
          'yinlv-rules',
          { syllables: s.map((x) => `${x.base}${x.tone}`) },
          { variety, alternation, homophone, score },
        ),
      ],
    };
  },
});
