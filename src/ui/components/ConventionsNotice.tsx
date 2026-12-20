import { CONVENTIONS_VERSION } from '../../engine/profile';
import { fmt, t } from '../../i18n';
import { linkConventions } from '../chartState';
import { lang } from '../state';

/** Says so when an opened link was made with other calculation conventions than this app's. */
export function ConventionsNotice() {
  const from = linkConventions.value;
  if (from === null) return null;
  return (
    <p class="note warn" role="status">
      {fmt(t(lang.value, 'linkConventionsOld'), { from, to: CONVENTIONS_VERSION })}
    </p>
  );
}
