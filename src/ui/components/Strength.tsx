import { BORDERLINE, STRENGTH_BANDS, type StrengthValue } from '../../engine/modules';
import { fmt, t } from '../../i18n';
import { bandName, elementName } from '../../i18n/glossary';
import { lang } from '../state';

const WIDTHS = [25, 17, 16, 17, 25];

export function Strength({ s }: { s: StrengthValue }) {
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'strengthTitle')}</h2>
      <p>
        <span
          style={{ color: `var(--${['wood', 'fire', 'earth', 'metal', 'water'][s.dmElement]})` }}
        >
          {t(L, 'dayMaster')} {elementName(L, s.dmElement)}
        </span>
        {' · '}
        {fmt(t(L, 'strengthScore'), { n: s.score.toFixed(1), band: bandName(L, s.band) })}
      </p>
      <div class="gauge" role="img" aria-label={`${s.score.toFixed(1)} / 100`}>
        {WIDTHS.map((w, i) => (
          <i key={STRENGTH_BANDS[i] ?? 'top'} style={{ width: `${w}%` }} />
        ))}
        <span class="mark" style={{ left: `${s.score}%` }} />
      </div>
      {s.borderline && (
        <span class="badge warn">{fmt(t(L, 'strengthBorderline'), { n: BORDERLINE })}</span>
      )}
      <p class="muted small">
        {fmt(t(L, 'strengthShares'), { s: s.score.toFixed(0), d: (100 - s.score).toFixed(0) })}
      </p>
    </section>
  );
}
