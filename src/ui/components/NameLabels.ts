/** Message keys for the name modules, by the convention nameMod<Module>, namePart..., etc. */
import type { Flag, SkipReason } from '../../engine/name';
import type { MessageKey } from '../../i18n';
import { en } from '../../i18n/messages';

export const pascal = (id: string): string =>
  id
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

/** A message key built from parts, or null when no such message exists (the caller shows the raw id). */
export function keyOf(...parts: string[]): MessageKey | null {
  const k = `name${parts.map(pascal).join('')}`;
  return k in en ? (k as MessageKey) : null;
}

export const moduleKey = (id: string) => keyOf('mod', id);
export const paramKey = (module: string, param: string) => keyOf('param', module, param);
export const optionKey = (module: string, param: string, option: string) =>
  keyOf('opt', module, param, option);

const SKIP_KEYS: Record<SkipReason, MessageKey> = {
  'needs-chart': 'nameSkipNeedsChart',
  'unknown-char': 'nameSkipUnknownChar',
  'not-computable': 'nameSkipNotComputable',
  'zero-weight': 'nameSkipZeroWeight',
  'unknown-module': 'nameSkipUnknownModule',
};
export const skipKey = (reason: SkipReason): MessageKey => SKIP_KEYS[reason];

const FLAG_KEYS: Record<string, MessageKey> = {
  'element-unknown': 'nameFlagElementUnknown',
  'element-contested': 'nameFlagElementContested',
  'element-low-confidence': 'nameFlagElementLowConfidence',
  'element-no-agreement': 'nameFlagElementNoAgreement',
  'taboo-char': 'nameFlagTabooChar',
  'avoid-char': 'nameFlagAvoidChar',
  'avoid-sound': 'nameFlagAvoidSound',
  'numeral-value': 'nameFlagNumeralValue',
  'unknown-char': 'nameFlagUnknownChar',
  'numerology-unverified': 'nameFlagNumerologyUnverified',
};
export const flagKey = (f: Flag): MessageKey | null => FLAG_KEYS[f.id] ?? null;

const PART_KEYS: Record<string, MessageKey> = {
  variety: 'namePartVariety',
  alternation: 'namePartAlternation',
  homophone: 'namePartHomophone',
  builtin: 'namePartBuiltin',
  avoid: 'namePartAvoid',
  ren: 'namePartRen',
  di: 'namePartDi',
  zong: 'namePartZong',
  wai: 'namePartWai',
  sancai: 'namePartSancai',
  'balance-before': 'namePartBalanceBefore',
  'balance-after': 'namePartBalanceAfter',
};
/** `char:1:沐` parts (the index in the name, then the character) show the character itself. */
export const partKey = (id: string): MessageKey | null => PART_KEYS[id] ?? null;
