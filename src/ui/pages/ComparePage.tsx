// Owner: Dev A. The same birth under two sets of time rules, side by side.
import type { Analysis } from '../../engine/analysis';
import { branchChar, stemChar } from '../../engine/ganzhi';
import type { FuyiValue, LuckValue, StrengthValue } from '../../engine/modules';
import type { Pillars } from '../../engine/pillars';
import { PILLAR_KEYS, type PillarKey } from '../../engine/sensitivity';
import { fmt, t } from '../../i18n';
import { bandName, elementName, pillarName } from '../../i18n/glossary';
import { analysis, analyzeWith, evaluateFor, rules } from '../chartState';
import { altRules, CompareRules } from '../components/CompareRules';
import '../components/compare.css';
import { CompareFamily } from '../components/CompareFamily';
import { compareMode } from '../components/CompareFamilyState';
import { CompareHours } from '../components/CompareHours';
import { CompareLuck } from '../components/CompareLuck';
import { ComparePartner } from '../components/ComparePartner';
import { CompareTiaohou } from '../components/CompareTiaohou';
import { lang } from '../state';

type Ok = Extract<Analysis, { status: 'ok' }>;

interface Summary {
  pillars: Pillars;
  hourKnown: boolean;
  strength: StrengthValue | null;
  fuyi: FuyiValue | null;
  luck: LuckValue | null;
}

function summarize(a: Ok): Summary {
  const ev = evaluateFor(a);
  const val = <R,>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null;
  return {
    pillars: a.result.pillars,
    hourKnown: a.hourKnown,
    strength: val<StrengthValue>('strength'),
    fuyi: val<FuyiValue>('fuyi'),
    luck: val<LuckValue>('luck'),
  };
}

const pillarText = (p: Pillars, k: PillarKey): string =>
  `${stemChar(p[k].stem)}${branchChar(p[k].branch)}`;

function ruleLabel(L: 'zh' | 'en', r: { solar: string; rollover: string }): string {
  const solar = { true: 'solarTrue', mean: 'solarMean', civil: 'solarCivil' } as const;
  const key = solar[r.solar as keyof typeof solar] ?? 'solarTrue';
  return `${t(L, key)} · ${r.rollover === '23' ? '23:00' : '00:00'}`;
}

function luckLine(L: 'zh' | 'en', v: LuckValue | null): string {
  if (!v) return t(L, 'compareLuckNone');
  const first = v.periods[0];
  return fmt(t(L, 'compareLuckLine'), {
    dir: t(L, v.forward ? 'luckForward' : 'luckReverse'),
    age: fmt(t(L, 'compareAge'), {
      y: v.startAge.years,
      m: v.startAge.months,
      d: v.startAge.days,
    }),
    pillar: first ? `${stemChar(first.pillar.stem)}${branchChar(first.pillar.branch)}` : '–',
  });
}

function RulesCompare() {
  const L = lang.value;
  const a = analysis.value;
  const bResult = a.status === 'ok' ? analyzeWith(altRules.value) : null;
  if (a.status !== 'ok' || !bResult || bResult.status !== 'ok') {
    return (
      <div>
        <h2>{t(L, 'compareTitle')}</h2>
        <p class="muted">{t(L, 'compareNeedsBirth')}</p>
      </div>
    );
  }
  const A = summarize(a);
  const B = summarize(bResult);
  const hour = a.hourKnown;
  const keys = PILLAR_KEYS.filter((k) => hour || k !== 'hour');
  const differing = keys.filter((k) => pillarText(A.pillars, k) !== pillarText(B.pillars, k));
  const useful = (f: FuyiValue | null): string =>
    f ? f.useful.map((e) => elementName(L, e)).join(L === 'zh' ? '、' : ', ') : '–';
  const strength = (s: StrengthValue | null): string =>
    s ? `${s.score.toFixed(1)} · ${bandName(L, s.band)}` : '–';
  const cell = (same: boolean) => (same ? '' : 'diff');

  return (
    <div>
      <h2>{t(L, 'compareTitle')}</h2>
      <p class="muted small">{t(L, 'compareIntro')}</p>
      <CompareRules />
      <p>
        {differing.length === 0
          ? t(L, 'compareSame')
          : fmt(t(L, 'compareDiffers'), {
              list: differing
                .map(
                  (k) =>
                    `${pillarName(L, k)} ${pillarText(A.pillars, k)} → ${pillarText(B.pillars, k)}`,
                )
                .join(L === 'zh' ? '；' : '; '),
            })}
      </p>
      <div class="scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{t(L, 'compareRowPillars')}</th>
              <th>
                {t(L, 'compareProfileA')}
                <div class="muted small">{ruleLabel(L, rules.value)}</div>
              </th>
              <th>
                {t(L, 'compareProfileB')}
                <div class="muted small">{ruleLabel(L, altRules.value)}</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {PILLAR_KEYS.map((k) => (
              <tr key={k}>
                <th scope="row">{pillarName(L, k)}</th>
                {k === 'hour' && !hour ? (
                  <td colSpan={2} class="muted">
                    {t(L, 'compareUnknownHour')}
                  </td>
                ) : (
                  <>
                    <td class="cell-big">{pillarText(A.pillars, k)}</td>
                    <td
                      class={`cell-big ${cell(pillarText(A.pillars, k) === pillarText(B.pillars, k))}`}
                    >
                      {pillarText(B.pillars, k)}
                    </td>
                  </>
                )}
              </tr>
            ))}
            <tr>
              <th scope="row">{t(L, 'compareRowStrength')}</th>
              <td>{strength(A.strength)}</td>
              <td class={cell(strength(A.strength) === strength(B.strength))}>
                {strength(B.strength)}
              </td>
            </tr>
            <tr>
              <th scope="row">{t(L, 'compareRowUseful')}</th>
              <td>{useful(A.fuyi)}</td>
              <td class={cell(useful(A.fuyi) === useful(B.fuyi))}>{useful(B.fuyi)}</td>
            </tr>
            <tr>
              <th scope="row">{t(L, 'compareRowLuck')}</th>
              <td>{luckLine(L, A.luck)}</td>
              <td class={cell(luckLine(L, A.luck) === luckLine(L, B.luck))}>
                {luckLine(L, B.luck)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The compare route: two sets of time rules on one birth, or the family (child and parents). */
export function ComparePage() {
  const L = lang.value;
  const mode = compareMode.value;
  return (
    <section class="card">
      <div class="tabs">
        {(['rules', 'luck', 'family', 'partner', 'hours', 'tiaohou'] as const).map((m) => (
          <button
            type="button"
            key={m}
            aria-pressed={mode === m}
            class={mode === m ? 'on' : ''}
            onClick={() => {
              compareMode.value = m;
            }}
          >
            {t(
              L,
              m === 'rules'
                ? 'compareTabRules'
                : m === 'luck'
                  ? 'compareTabLuck'
                  : m === 'family'
                    ? 'compareTabFamily'
                    : m === 'partner'
                      ? 'compareTabPartner'
                      : m === 'hours'
                        ? 'compareTabHours'
                        : 'compareTabTiaohou',
            )}
          </button>
        ))}
      </div>
      {mode === 'rules' ? (
        <RulesCompare />
      ) : mode === 'luck' ? (
        <CompareLuck />
      ) : mode === 'family' ? (
        <CompareFamily />
      ) : mode === 'partner' ? (
        <ComparePartner />
      ) : mode === 'hours' ? (
        <CompareHours />
      ) : (
        <CompareTiaohou />
      )}
    </section>
  );
}
