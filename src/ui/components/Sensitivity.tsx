import { type Analysis, NEAR_BOUNDARY_MIN, WINDOW_MIN } from '../../engine/analysis';
import { pillarName as ganzhi } from '../../engine/ganzhi';
import type { BoundaryEvent } from '../../engine/sensitivity';
import { fmt, t } from '../../i18n';
import { pillarInitial, pillarName } from '../../i18n/glossary';
import { rules } from '../chartState';
import { lang } from '../state';

type Ok = Extract<Analysis, { status: 'ok' }>;

const W = 600;
const HALF = 270;
const x = (min: number): number => W / 2 + (min / WINDOW_MIN) * HALF;
const signed = (n: number): string => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`;

function Ribbon({ events }: { events: BoundaryEvent[] }) {
  const L = lang.value;
  const ticks = [-120, -90, -60, -30, 0, 30, 60, 90, 120];
  return (
    <svg
      viewBox={`0 0 ${W} 100`}
      class="ribbon"
      role="img"
      aria-label={fmt(t(L, 'sensTimeTitle'), { n: WINDOW_MIN })}
    >
      <line
        x1={x(-WINDOW_MIN)}
        x2={x(WINDOW_MIN)}
        y1="54"
        y2="54"
        stroke="var(--border)"
        stroke-width="2"
      />
      {ticks.map((m) => (
        <g key={m}>
          <line x1={x(m)} x2={x(m)} y1="50" y2="58" stroke="var(--muted)" />
          <text x={x(m)} y="76" text-anchor="middle" font-size="11" fill="var(--muted)">
            {m === 0 ? '0' : `${signed(m)}′`}
          </text>
        </g>
      ))}
      {events.map((e) => (
        <g key={e.utcMs}>
          <title>{`${signed(e.deltaMin)}′`}</title>
          <line
            x1={x(e.deltaMin)}
            x2={x(e.deltaMin)}
            y1="22"
            y2="62"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <text x={x(e.deltaMin)} y="16" text-anchor="middle" font-size="12" fill="var(--accent)">
            {e.changed.map((k) => pillarInitial(L, k)).join('')}
          </text>
        </g>
      ))}
      <circle cx={x(0)} cy="54" r="6" fill="var(--text)" />
    </svg>
  );
}

export function Sensitivity({ a }: { a: Ok }) {
  const L = lang.value;
  const s = a.stability;
  const stable = !s.timeSensitive && !s.conventionSensitive && !s.predicted;
  const solarKeys = { true: 'solarTrue', mean: 'solarMean', civil: 'solarCivil' } as const;
  const cur = rules.value;
  return (
    <section class="card">
      <h2>{t(L, 'sensTitle')}</h2>
      <div class="badges">
        {stable && a.hourKnown && <span class="badge ok">{t(L, 'badgeStable')}</span>}
        {s.timeSensitive && (
          <span class="badge warn">
            {t(L, 'badgeNear')} (≤ {NEAR_BOUNDARY_MIN}′)
          </span>
        )}
        {s.conventionSensitive && <span class="badge warn">{t(L, 'badgeConvention')}</span>}
        {s.predicted && <span class="badge warn">{t(L, 'badgePredicted')}</span>}
      </div>
      {!a.hourKnown ? (
        <p class="muted small">{t(L, 'sensHourUnknownNote')}</p>
      ) : (
        <>
          <h3>{fmt(t(L, 'sensTimeTitle'), { n: WINDOW_MIN })}</h3>
          <Ribbon events={a.events} />
          {a.events.length === 0 ? (
            <p class="muted small">{fmt(t(L, 'sensNone'), { n: WINDOW_MIN })}</p>
          ) : (
            <div class="scroll">
              <table>
                <tbody>
                  {a.events.map((e) => (
                    <tr key={e.utcMs}>
                      <td>
                        {signed(e.deltaMin)}′ (
                        {e.deltaMin < 0 ? t(L, 'dirBefore') : t(L, 'dirAfter')})
                      </td>
                      <td>
                        {e.changed
                          .map(
                            (k) =>
                              `${pillarName(L, k)} ${ganzhi(e.before[k])}→${ganzhi(e.after[k])}`,
                          )
                          .join('; ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <h3>{t(L, 'sensRulesTitle')}</h3>
          <div class="scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    <span class="sr-only">{t(L, 'familyRowHead')}</span>
                  </th>
                  <th>23:00</th>
                  <th>00:00</th>
                </tr>
              </thead>
              <tbody>
                {(['true', 'mean', 'civil'] as const).map((solar) => (
                  <tr key={solar}>
                    <th scope="row">{t(L, solarKeys[solar])}</th>
                    {(['23', '00'] as const).map((rollover) => {
                      const c = a.matrix.find((m) => m.solar === solar && m.rollover === rollover);
                      const current = cur.solar === solar && cur.rollover === rollover;
                      return (
                        <td
                          key={rollover}
                          class={`${current ? 'cur' : ''}${c?.differs ? ' diff' : ''}`}
                        >
                          {c ? `${ganzhi(c.pillars.day)} ${ganzhi(c.pillars.hour)}` : ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted small">{t(L, 'sensRulesNote')}</p>
        </>
      )}
      {s.predicted && <p class="muted small">{t(L, 'sensPredictedNote')}</p>}
    </section>
  );
}
