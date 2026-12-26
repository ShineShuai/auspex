import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { download } from '../download';
import { damaged, discardDamaged, fileDamaged } from '../profilesState';
import { lang } from '../state';

export function FileDamaged() {
  return (
    <p class="note warn" role="alert">
      {t(lang.value, 'storeDamaged')}
    </p>
  );
}

/** Saved profiles that could not be read: the original can be downloaded, repaired and imported. */
export function DamagedNotice() {
  const L = lang.value;
  const [confirming, setConfirming] = useState(false);
  const text = damaged.value;
  if (fileDamaged.value) return <FileDamaged />;
  if (text === null) return null;
  return (
    <p class="note warn" role="status">
      {t(L, 'damagedNote')}{' '}
      <button type="button" onClick={() => download('auspex-damaged-profiles.json', text)}>
        {t(L, 'damagedDownload')}
      </button>{' '}
      <button type="button" onClick={confirming ? discardDamaged : () => setConfirming(true)}>
        {t(L, confirming ? 'damagedConfirm' : 'damagedDelete')}
      </button>
    </p>
  );
}
