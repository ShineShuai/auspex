import { useState } from 'preact/hooks';
import { fmt, type MessageKey, t } from '../../i18n';
import { discardPrevious, previousDay } from '../previousCopy';
import { restorePrevious } from '../profilesState';
import { lang } from '../state';

const tr = (key: MessageKey) => t(lang.value, key);

/** Bring profiles back from the earlier copy, or delete it. Nothing when there is none. */
export function PreviousCopy() {
  const [added, setAdded] = useState<number | null>(null);
  const day = previousDay.value;
  if (!day) return null;
  return (
    <span class="previous-copy">
      <button
        type="button"
        onClick={async () => setAdded(await restorePrevious(tr('previousMark')))}
      >
        {fmt(tr('previousAdd'), { day })}
      </button>{' '}
      <button type="button" onClick={discardPrevious}>
        {tr('previousDelete')}
      </button>
      {added === 0 && ` ${tr('previousNothing')}`}
      {!!added && ` ${fmt(tr('previousAdded'), { n: added })}`}
    </span>
  );
}
