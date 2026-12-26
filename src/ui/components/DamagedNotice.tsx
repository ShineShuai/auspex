import { useState } from 'preact/hooks';
import { fmt, type MessageKey, t } from '../../i18n';
import { download } from '../download';
import type { SavedProfile } from '../profileList';
import {
  applyRepair,
  damaged,
  discardDamaged,
  fileDamaged,
  lost,
  readRepair,
  recoverDamaged,
} from '../profilesState';
import { lang } from '../state';
import { isSealed } from '../vault';
import { PreviousCopy } from './PreviousCopy';

const tr = (key: MessageKey) => t(lang.value, key);
const DOWNLOAD = 'auspex-damaged-profiles.json';

/** The profile file cannot be read in full: say so, count what survives, repair on request. */
export function FileDamaged() {
  const [plan, setPlan] = useState<{ original: string; list: SavedProfile[] } | null>(null);
  const check = async () => {
    try {
      setPlan(await readRepair(tr('recoveredCut')));
    } catch {
      setPlan({ original: '', list: [] }); // the file is gone
    }
  };
  return (
    <p class="note warn" role="alert">
      {tr('storeDamaged')}{' '}
      {!plan && (
        <button type="button" onClick={check}>
          {tr('repairCheck')}
        </button>
      )}
      {plan?.list.length === 0 && tr('repairNone')}
      {plan && plan.list.length > 0 && (
        <>
          {fmt(tr('repairFound'), { n: plan.list.length })}{' '}
          <button
            type="button"
            onClick={() => {
              download(DOWNLOAD, plan.original);
              applyRepair(plan.list);
            }}
          >
            {tr('repairApply')}
          </button>
        </>
      )}
    </p>
  );
}

/** Saved profiles that could not be read: recover them from the kept copy, or take it away. */
export function DamagedNotice() {
  const [confirming, setConfirming] = useState(false);
  const [recovered, setRecovered] = useState<number | null>(null);
  const text = damaged.value;
  if (fileDamaged.value) return <FileDamaged />;
  if (text === null) {
    return lost ? (
      <p class="note warn" role="status">
        {tr('listLost')} <PreviousCopy />
      </p>
    ) : null;
  }
  // An encrypted copy is only here when the list did not open and the earlier copy was used.
  const opaque = isSealed(text);
  return (
    <p class="note warn" role="status">
      {tr(opaque ? 'listEarlier' : 'damagedNote')}{' '}
      {!opaque && (
        <>
          <button type="button" onClick={() => setRecovered(recoverDamaged(tr('recoveredCut')))}>
            {tr('damagedRecover')}
          </button>{' '}
        </>
      )}
      <button type="button" onClick={() => download(DOWNLOAD, text)}>
        {tr('damagedDownload')}
      </button>{' '}
      <button type="button" onClick={confirming ? discardDamaged : () => setConfirming(true)}>
        {tr(confirming ? 'damagedConfirm' : 'damagedDelete')}
      </button>
      {recovered === 0 && ` ${tr('damagedNothing')}`}
      {!!recovered && ` ${fmt(tr('recovered'), { n: recovered })}`} {!opaque && <PreviousCopy />}
    </p>
  );
}
