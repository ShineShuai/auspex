// Above the result: whose chart it is and the birth data, each edited in a sheet.
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { birth } from '../chartState';
import { lang } from '../state';
import { InputPanel } from './InputPanel';
import { ProfileList, profileName } from './Settings';
import { Sheet } from './Sheet';

export function ChartBar() {
  const L = lang.value;
  const [sheet, setSheet] = useState<'who' | 'birth' | null>(null);
  const close = () => setSheet(null);
  const b = birth.value;
  return (
    <>
      <div class="card actions">
        <button type="button" class="who" onClick={() => setSheet('who')}>
          {profileName()} ▾
        </button>
        <button type="button" class="born" onClick={() => setSheet('birth')}>
          {b.date} {b.time}
        </button>
      </div>
      <Sheet open={sheet === 'who'} label={t(L, 'whoseChart')} onClose={close}>
        <ProfileList onPick={close} />
        <a href="#/settings/data">{t(L, 'manageProfiles')}</a>
      </Sheet>
      <Sheet open={sheet === 'birth'} label={t(L, 'birthData')} onClose={close}>
        <InputPanel />
      </Sheet>
    </>
  );
}
