import { useState } from 'preact/hooks';
import { exportChart } from '../../engine/export';
import { profileId } from '../../engine/profile';
import { t } from '../../i18n';
import { chartSummary } from '../../i18n/summary';
import type { CardContext } from '../cards';
import { chartPng } from '../chartImage';
import { chartImageData } from '../chartImageData';
import { birth, modules, resolvedSelection, rules } from '../chartState';
import { download } from '../download';
import { lang } from '../state';

export function ExportCard({ a, ev, val }: CardContext) {
  const L = lang.value;
  const [status, setStatus] = useState<'idle' | 'copied' | 'fail' | 'noImage'>('idle');
  const [withBirth, setWithBirth] = useState(false); // as in share links: private until chosen
  const selection = resolvedSelection(modules.value);
  const id = profileId({ rules: rules.value, modules: selection });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        chartSummary({ L, a, input: birth.value, rules: rules.value, profile: id, val }),
      );
      setStatus('copied');
    } catch {
      setStatus('fail');
    }
  };
  const save = () => {
    const data = exportChart({
      a,
      ev,
      input: { ...birth.value },
      rules: rules.value,
      selection,
    });
    const day = birth.value.date.replace(/[^0-9A-Za-z-]/g, '');
    download(`auspex-${day}-${id}.json`, `${JSON.stringify(data, null, 2)}\n`);
  };
  const image = async () => {
    const data = chartImageData(L, { a, val }, withBirth ? birth.value : null);
    try {
      download(`auspex-chart-${id}.png`, await chartPng(data)); // the name carries no date
      setStatus('idle');
    } catch {
      setStatus('noImage');
    }
  };
  return (
    <section class="card no-print">
      <h2>{t(L, 'exportTitle')}</h2>
      <div class="actions">
        <button type="button" onClick={copy}>
          {t(L, 'exportCopy')}
        </button>
        <button type="button" onClick={save}>
          {t(L, 'exportJson')}
        </button>
        <button type="button" onClick={image}>
          {t(L, 'exportImage')}
        </button>
        <button type="button" onClick={() => window.print()}>
          {t(L, 'exportPrint')}
        </button>
        <span class="muted small" role="status">
          {status === 'copied'
            ? t(L, 'exportCopied')
            : status === 'fail'
              ? t(L, 'exportFail')
              : status === 'noImage'
                ? t(L, 'exportImageFail')
                : ''}
        </span>
      </div>
      <label class="inline small">
        <input
          type="checkbox"
          checked={withBirth}
          onChange={(e) => setWithBirth(e.currentTarget.checked)}
        />
        {t(L, 'exportWithBirth')}
      </label>
      <p class="muted small">
        {t(L, 'exportImageNote')} {t(L, 'exportNote')}
      </p>
    </section>
  );
}
