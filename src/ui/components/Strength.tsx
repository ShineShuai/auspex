import {
  BORDERLINE,
  type HourRange,
  type SpreadVariant,
  STRENGTH_BANDS,
  type StrengthSpread,
  type StrengthValue,
} from '../../engine/modules';
import { fmt, t } from '../../i18n';
import { bandName, elementName } from '../../i18n/glossary';
import { lang } from '../state';
import './spread.css';

const WIDTHS = [25, 17, 16, 17, 25];

const leanKey = (lean: 'weak' | 'strong' | 'mixed') =>
  lean === 'weak' ? 'leanWeak' : lean === 'strong' ? 'leanStrong' : 'leanMixed';

/** "hidden stems off", "month weight ×2", ... for the one parameter a variant changes. */
function whatChanged(L: 'zh' | 'en', v: SpreadVariant): string {
  const [key] = v.changed;
  if (key === 'hidden') return t(L, v.params.hidden ? 'spreadHiddenOn' : 'spreadHiddenOff');
  if (key === 'seasonal')
    return t(L, v.params.seasonal ? 'spreadSeasonalOn' : 'spreadSeasonalOff');
  return fmt(t(L, 'spreadMonthK'), { k: v.params.monthK });
}

export function Strength({
  s,
  spread,
  range,
}: {
  s: StrengthValue;
  spread?: StrengthSpread | null;
  range?: HourRange | null;
}) {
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
      {range && (
        <p class="small">
          {fmt(t(L, 'hourRangeText'), {
            n: range.count,
            min: range.scoreMin.toFixed(1),
            max: range.scoreMax.toFixed(1),
            lean: t(L, leanKey(range.lean)),
          })}
        </p>
      )}
      {spread && (
        <div class="spread">
          <h3>{t(L, 'spreadTitle')}</h3>
          <p class="small">
            {fmt(t(L, 'spreadRange'), {
              min: spread.scoreMin.toFixed(1),
              max: spread.scoreMax.toFixed(1),
              lo: bandName(L, spread.bandMin),
              hi: bandName(L, spread.bandMax),
            })}{' '}
            {spread.leanFlips ? (
              <span class="badge warn">{t(L, 'spreadFlips')}</span>
            ) : (
              t(L, 'spreadSame')
            )}
          </p>
          {spread.leanFlips && (
            <ul class="small">
              {spread.singles.slice(0, 3).map((v) => (
                <li key={`${v.params.hidden}-${v.params.monthK}-${v.params.seasonal}`}>
                  {fmt(t(L, 'spreadSingle'), {
                    what: whatChanged(L, v),
                    score: v.score.toFixed(1),
                    band: bandName(L, v.band),
                    lean: t(L, leanKey(v.lean)),
                  })}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
