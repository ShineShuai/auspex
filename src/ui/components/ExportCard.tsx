import { useState } from 'preact/hooks';
import { exportChart } from '../../engine/export';
import { profileId } from '../../engine/profile';
import { t } from '../../i18n';
import { chartSummary } from '../../i18n/summary';
import type { CardContext } from '../cards';
import { birth, modules, resolvedSelection, rules } from '../chartState';
import { lang } from '../state';

/** Trigger a download of `text` as a file, without a server. */
function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function ExportCard({ a, ev, val }: CardContext) {
  const L = lang.value;
  const [status, setStatus] = useState<'idle' | 'copied' | 'fail'>('idle');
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
        <button type="button" onClick={() => window.print()}>
          {t(L, 'exportPrint')}
        </button>
        <span class="muted small" role="status">
          {status === 'copied'
            ? t(L, 'exportCopied')
            : status === 'fail'
              ? t(L, 'exportFail')
              : ''}
        </span>
      </div>
      <p class="muted small">{t(L, 'exportNote')}</p>
    </section>
  );
}
