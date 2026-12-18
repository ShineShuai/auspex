import { stemChar } from '../../engine/ganzhi';
import { type FuyiValue, STRENGTH_BANDS, type TiaohouValue } from '../../engine/modules';
import { fmt, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { lang } from '../state';

const NAMES = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

function Chips({ elements }: { elements: number[] }) {
  const L = lang.value;
  return (
    <span class="chips">
      {elements.map((e) => (
        <span
          key={e}
          class="chip"
          style={{ borderColor: `var(--${NAMES[e]})`, color: `var(--${NAMES[e]})` }}
        >
          {elementName(L, e)}
        </span>
      ))}
    </span>
  );
}

/** In the balanced band the lean is a coin toss at 50: say which side it fell on and show the other lists. */
function Balanced({ fuyi }: { fuyi: FuyiValue }) {
  const L = lang.value;
  const side = (lean: 'weak' | 'strong'): string =>
    t(L, lean === 'weak' ? 'sideWeak' : 'sideStrong');
  const otherLean = fuyi.lean === 'weak' ? 'strong' : 'weak';
  return (
    <>
      <p class="muted small">
        {t(L, 'usefulBalanced')}{' '}
        {fmt(t(L, 'usefulBalancedSide'), {
          score: fuyi.score.toFixed(1),
          lo: STRENGTH_BANDS[1],
          hi: STRENGTH_BANDS[2],
          side: side(fuyi.lean),
        })}
      </p>
      <p class="small">
        {fmt(t(L, 'usefulOther'), { side: side(otherLean) })}: {t(L, 'usefulUseful')}:{' '}
        <Chips elements={fuyi.other.useful} /> · {t(L, 'usefulAvoid')}:{' '}
        <Chips elements={fuyi.other.avoid} />
      </p>
    </>
  );
}

export function Useful({
  fuyi,
  tiaohou,
}: {
  fuyi: FuyiValue | null;
  tiaohou: TiaohouValue | null;
}) {
  const L = lang.value;
  const needKey = !tiaohou
    ? null
    : tiaohou.needs.includes(1)
      ? 'tiaohouFire'
      : tiaohou.needs.includes(4)
        ? 'tiaohouWater'
        : 'tiaohouNone';
  const agree =
    fuyi && tiaohou && tiaohou.needs.length > 0
      ? tiaohou.needs.every((n) => fuyi.useful.includes(n))
      : null;
  return (
    <section class="card">
      <h2>{t(L, 'usefulTitle')}</h2>
      {fuyi && (
        <div>
          <h3>{t(L, 'usefulFuyi')}</h3>
          <p>
            {t(L, 'usefulUseful')}: <Chips elements={fuyi.useful} /> · {t(L, 'usefulAvoid')}:{' '}
            <Chips elements={fuyi.avoid} />
          </p>
          {fuyi.balanced && <Balanced fuyi={fuyi} />}
        </div>
      )}
      {tiaohou && needKey && (
        <div>
          <h3>{t(L, 'usefulTiaohou')}</h3>
          {tiaohou.method === 'seasonal' && (
            <p>
              {fmt(t(L, 'usefulTemp'), { t: tiaohou.temperature })} · {t(L, needKey)}{' '}
              <Chips elements={tiaohou.needs} />
            </p>
          )}
          {tiaohou.classic.length > 0 && (
            <p class="small">
              {fmt(t(L, 'usefulClassic'), { stems: tiaohou.classic.map(stemChar).join('、') })}{' '}
              <span class="badge warn">{t(L, 'usefulUnreviewed')}</span>
              {tiaohou.method === 'qiongtong' && (
                <>
                  <br />
                  {t(L, 'usefulClassicUsed')} <Chips elements={tiaohou.needs} />
                </>
              )}
            </p>
          )}
        </div>
      )}
      {agree !== null && <p class="muted small">{t(L, agree ? 'usefulAgree' : 'usefulDiffer')}</p>}
    </section>
  );
}
