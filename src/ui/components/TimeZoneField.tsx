import { useState } from 'preact/hooks';
import { validZone } from '../../engine/analysis';
import { t } from '../../i18n';
import { lang } from '../state';

/**
 * A time zone field that keeps what the user typed. "Asia/Sh" is not a zone, and the chart must not turn into an
 * error card while a name is typed: only a known zone is passed on, the field says so while the text is not one, and
 * on blur it shows the last zone again.
 */
export function TimeZoneField({
  value,
  onValue,
}: {
  value: string;
  onValue: (tz: string) => void;
}) {
  const L = lang.value;
  const [draft, setDraft] = useState<string | null>(null);
  const unknown = draft !== null && !validZone(draft.trim());
  return (
    <>
      <input
        type="text"
        value={draft ?? value}
        aria-invalid={unknown || undefined}
        onInput={(e) => {
          const text = e.currentTarget.value;
          setDraft(text);
          if (validZone(text.trim())) onValue(text.trim());
        }}
        onBlur={() => setDraft(null)}
      />
      {unknown && (
        <span class="muted small" role="status">
          {t(L, 'errTz')}
        </span>
      )}
    </>
  );
}
