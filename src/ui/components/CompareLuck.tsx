import type { Ok } from '../../engine/compareFamily';
import { branchChar, stemChar } from '../../engine/ganzhi';
import { type EnumSpec, evaluate, type LuckValue, registry } from '../../engine/modules';
import { fmt, type MessageKey, t } from '../../i18n';
import { analysis, birth, modules } from '../chartState';
import { lang } from '../state';
import { LuckChoice } from './Luck';

// The same birth under every way of counting the start of the luck pillars.
const START_KEYS = {
  days: 'optLuckStartDays',
  minutes: 'optLuckStartMinutes',
  precise: 'optLuckStartPrecise',
} as const satisfies Record<string, MessageKey>;
const AGE_KEYS = {
  xu: 'optLuckAgeXu',
  zhou: 'optLuckAgeZhou',
} as const satisfies Record<string, MessageKey>;

const pad = (n: number): string => String(n).padStart(2, '0');

/** The luck value for the chart's birth with some luck parameters replaced; null when it cannot be computed. */
function luckWith(a: Ok, patch: Record<string, unknown>): LuckValue | null {
  const { gender } = birth.value;
  const ev = evaluate(
    {
      pillars: a.result.pillars,
      hourKnown: a.hourKnown,
      birth: { utcMs: a.utcMs, localMs: a.localMs, ...(gender ? { gender } : {}) },
    },
    { enabled: ['luck'], params: { luck: { ...modules.value.params.luck, ...patch } } },
  );
  return (ev.results.luck?.value as LuckValue | undefined) ?? null;
}

const optionsOf = (key: 'start' | 'age'): readonly string[] =>
  (registry.modules.find((m) => m.id === 'luck')?.params[key] as EnumSpec | undefined)?.options ??
  [];

const labelOf = (L: 'zh' | 'en', map: Record<string, MessageKey>, id: string): string =>
  id in map ? t(L, map[id] as MessageKey) : id;

export function CompareLuck() {
  const L = lang.value;
  const a = analysis.value;
  if (a.status !== 'ok') return <p class="muted">{t(L, 'compareNeedsBirth')}</p>;

  const current = resolvedParam('start');
  const currentAge = resolvedParam('age');
  const rows = optionsOf('start').map((id) => ({ id, v: luckWith(a, { start: id }) }));
  const probe = rows.find((r) => r.v)?.v ?? null;
  if (!probe)
    return (
      <>
        <p class="muted">{t(L, 'luckNeedGender')}</p>
        <LuckChoice />
      </>
    );

  const startAge = (v: LuckValue): string => {
    const { years: y, months: m, days: d, hours: h } = v.startAge;
    return fmt(t(L, 'compareAge'), { y, m, d }) + (h > 0 ? fmt(t(L, 'luckConvHours'), { h }) : '');
  };
  const startDate = (v: LuckValue): string =>
    `${v.start.y}-${pad(v.start.mo)}-${pad(v.start.d)} ${pad(v.start.h)}:${pad(v.start.mi)}`;
  const first = (v: LuckValue): string => {
    const p = v.periods[0];
    return p
      ? `${stemChar(p.pillar.stem)}${branchChar(p.pillar.branch)} ${p.startYear}–${p.endYear}`
      : '–';
  };
  const ages = (v: LuckValue): string =>
    v.periods
      .slice(0, 3)
      .map((p) => p.ageFrom)
      .join(' / ');

  const base = rows.find((r) => r.id === current)?.v ?? probe;
  const cell = (same: boolean) => (same ? '' : 'diff');
  const ageRows = optionsOf('age').map((id) => ({
    id,
    v: luckWith(a, { start: current, age: id }),
  }));
  const ageBase = ageRows.find((r) => r.id === currentAge)?.v ?? probe;

  return (
    <div class="luck-conventions">
      <p class="muted small">{t(L, 'luckConvIntro')}</p>
      <p class="small">
        {fmt(t(L, 'luckConvDirection'), {
          dir: t(L, probe.forward ? 'luckForward' : 'luckReverse'),
        })}
        {probe.approximate && ` ${t(L, 'luckApprox')}`}
      </p>
      <div class="scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{t(L, 'luckConvMethod')}</th>
              <th>{t(L, 'luckConvStartsAt')}</th>
              <th>{t(L, 'luckConvStartDate')}</th>
              <th>{t(L, 'luckConvFirst')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, v }) =>
              v ? (
                <tr key={id} class={id === current ? 'current' : ''}>
                  <th scope="row">
                    {labelOf(L, START_KEYS, id)}
                    {id === current && ` ${t(L, 'luckConvCurrent')}`}
                  </th>
                  <td class={cell(startAge(v) === startAge(base))}>{startAge(v)}</td>
                  <td class={cell(startDate(v) === startDate(base))}>{startDate(v)}</td>
                  <td class={cell(first(v) === first(base))}>{first(v)}</td>
                </tr>
              ) : null,
            )}
          </tbody>
        </table>
      </div>
      <h3>{t(L, 'luckConvAgeHead')}</h3>
      <div class="scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{t(L, 'paramLuckAge')}</th>
              <th>{t(L, 'luckConvAges')}</th>
            </tr>
          </thead>
          <tbody>
            {ageRows.map(({ id, v }) =>
              v ? (
                <tr key={id} class={id === currentAge ? 'current' : ''}>
                  <th scope="row">
                    {labelOf(L, AGE_KEYS, id)}
                    {id === currentAge && ` ${t(L, 'luckConvCurrent')}`}
                  </th>
                  <td class={cell(ages(v) === ages(ageBase))}>{ages(v)}</td>
                </tr>
              ) : null,
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The value of a luck parameter in the chart's own selection (the default when untouched). */
function resolvedParam(key: 'start' | 'age'): string {
  const spec = registry.modules.find((m) => m.id === 'luck')?.params[key] as EnumSpec | undefined;
  const raw = modules.value.params.luck?.[key];
  return typeof raw === 'string' && spec?.options.includes(raw) ? raw : (spec?.default ?? '');
}
