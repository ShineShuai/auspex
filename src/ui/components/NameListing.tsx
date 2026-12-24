import type { Bar } from '../../engine/name';
import { fmt, type Lang, t } from '../../i18n';
import { suggestOptions, typedListing } from '../nameState';
import { lang } from '../state';

const BAR_KEYS = {
  length: 'suggestBarLength',
  repeat: 'suggestBarRepeat',
  data: 'suggestBarData',
  surname: 'suggestBarSurname',
  set: 'suggestBarSet',
  luck: 'suggestBarLuck',
  sex: 'suggestBarSex',
  taboo: 'suggestBarTaboo',
  avoid: 'suggestBarAvoid',
  nameSex: 'suggestBarNameSex',
  wish: 'suggestBarWish',
} as const;

function barText(L: Lang, bar: Bar): string {
  const sound = bar.why === 'avoid' && bar.term !== bar.ch ? bar.term : '';
  return fmt(t(L, sound ? 'suggestBarAvoidSound' : BAR_KEYS[bar.why]), {
    ch: 'ch' in bar ? bar.ch : '',
    sound,
    n: suggestOptions.value.givenLength,
  });
}

/** Whether the suggestions can list the typed name, and if not, why. */
export function ListingNote() {
  const L = lang.value;
  const listing = typedListing.value;
  if (!listing) return null;
  if (listing.bars.length > 0) {
    const reasons = listing.bars.map((b) => barText(L, b)).join(L === 'zh' ? '；' : '; ');
    return <p class="note warn">{fmt(t(L, 'suggestBarred'), { reasons })}</p>;
  }
  if (listing.total === null) return null;
  return (
    <p class="muted small">{fmt(t(L, 'suggestListed'), { score: listing.total.toFixed(1) })}</p>
  );
}
