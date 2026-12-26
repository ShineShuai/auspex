import { resolveParams } from '../../engine/modules';
import type {
  ElementInfo,
  ElementScheme,
  Flag,
  NameContext,
  ScoreReport,
} from '../../engine/name';
import {
  type ElementFitParams,
  fitParamsOf,
  nameRegistry,
  silentSources,
  VETO_CAP,
} from '../../engine/name';
import { fmt, type Lang, type MessageKey, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { BAND_KEYS, headlineScore, scoreBand } from '../nameScore';
import {
  checkWholeName,
  chooseReading,
  type NameEvidence,
  nameChart,
  nameEvidence,
  nameInput,
  nameSelection,
  nameView,
} from '../nameState';
import { lang } from '../state';
import { explainNameStep } from './NameExplain';
import { flagKey, keyOf, moduleKey, partKey, skipKey } from './NameLabels';
import { NumeralCounts } from './NameNumerals';
import { NameSchools, schoolName } from './NameSchools';
import { ShortlistStar } from './NameShortlist';
import './name.css';

const ELEMENT_VARS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

function flagText(L: Lang, f: Flag): string {
  const key = flagKey(f);
  if (!key) return f.id;
  const d = f.data ?? {};
  const category = typeof d.category === 'string' ? d.category : '';
  const categoryKey = category ? keyOf('taboo', category) : null; // nameTaboo<Category>
  return fmt(t(L, key), {
    ch: String(d.ch ?? ''),
    sound: String(d.sound ?? ''),
    category: categoryKey ? t(L, categoryKey) : category,
    grid: String(d.grid ?? ''),
    n: String(d.n ?? ''),
  });
}

function Chars({ ctx }: { ctx: NameContext }) {
  const L = lang.value;
  const fit = nameRegistry.modules.find((m) => m.id === 'element-fit');
  const scheme = (
    fit ? resolveParams(fit.params, nameSelection.value.params['element-fit']).scheme : 'auto'
  ) as ElementScheme;
  const sourceName = (source: NonNullable<ElementInfo['source']>): string => {
    if (source === 'radical') return t(L, 'nameCharSourceRadical');
    if (source === 'table') return t(L, 'nameCharSourceTable');
    if (source === 'manual') return t(L, 'nameCharSourceManual');
    return schoolName(L, source);
  };
  return (
    <>
      <div class="name-chars">
        {ctx.chars.map((c, i) => {
          const info = c.record ? ctx.table.element(c.ch, scheme, c.record.pinyin) : null;
          return (
            <div class="name-char" key={`${c.ch}${i}`}>
              <span class="big-char">{c.ch}</span>
              <span class="muted small">
                {t(L, c.role === 'surname' ? 'nameRoleSurname' : 'nameRoleGiven')}
              </span>
              {c.record ? (
                <>
                  {c.record.readings ? (
                    <select
                      class="name-reading"
                      aria-label={`${t(L, 'nameCharReading')} ${c.ch}`}
                      value={c.record.pinyin}
                      onChange={(e) => chooseReading(i, c.ch, e.currentTarget.value)}
                    >
                      {c.record.readings.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div>{c.record.pinyin}</div>
                  )}
                  <div class="small">
                    {fmt(t(L, 'nameCharStrokes'), {
                      k: c.record.kangxi || '?',
                      m: c.record.modern || '?',
                    })}
                  </div>
                  {info?.element != null && info.source ? (
                    <div class="small" style={{ color: `var(--${ELEMENT_VARS[info.element]})` }}>
                      {fmt(t(L, 'nameCharElement'), {
                        element: (info.elements ?? [info.element])
                          .map((e) => elementName(L, e))
                          .join('/'),
                        source: sourceName(info.source),
                      })}
                    </div>
                  ) : (
                    <div class="small muted">{t(L, 'nameCharNoElement')}</div>
                  )}
                  {info?.contested && <span class="badge warn">{t(L, 'nameCharContested')}</span>}
                </>
              ) : (
                <div class="small error">{t(L, 'nameCharNotFound')}</div>
              )}
            </div>
          );
        })}
      </div>
      <NameSchools ctx={ctx} scheme={scheme} />
    </>
  );
}

/** What a defect module takes off, in the language `L`: no sign and no "0.0" for a deduction that rounds to nothing. */
function deduction(points: number, max: number, L: Lang): string {
  const off = Math.abs(points).toFixed(1);
  return fmt(t(L, Number(off) === 0 ? 'nameDeductNone' : 'nameDeduct'), { points: off, max });
}

function Modules({ report }: { report: ScoreReport }) {
  const L = lang.value;
  return (
    <table class="name-table">
      <tbody>
        {report.modules.map((m) => {
          const key = moduleKey(m.id);
          return (
            <tr key={m.id}>
              <th scope="row">{key ? t(L, key) : m.id}</th>
              <td>{m.score.toFixed(1)}</td>
              <td class="muted small">
                {m.role === 'defect'
                  ? deduction(m.points, m.weight, L)
                  : fmt(t(L, 'nameShare'), { weight: Math.round(m.share * 100) })}
              </td>
              <td class="name-parts">
                {m.parts.map((p) => {
                  const k = partKey(p.id);
                  const text = k
                    ? t(L, k)
                    : p.id.startsWith('char:')
                      ? p.id.slice(p.id.lastIndexOf(':') + 1)
                      : p.id;
                  return (
                    <span class="name-part" key={p.id}>
                      {`${text} ${p.score.toFixed(0)}`}
                    </span>
                  );
                })}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const rec = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
const list = (v: unknown): number[] => (Array.isArray(v) ? v.map(num) : []);

const SOURCE_ROWS = [
  ['fuyi', 'nameFitSourceFuyi'],
  ['season', 'nameFitSourceSeason'],
  ['lack', 'nameFitSourceLack'],
  ['manual', 'nameFitSourceManual'],
] as const;

/** What each element is worth to the chart in `coverage` mode, by source; or why the mode has nothing to say. */
function NameWeights({ report }: { report: ScoreReport }) {
  const L = lang.value;
  const fit = report.trace.find((s) => s.rule === 'element-fit-coverage');
  if (!fit) {
    const skipped = report.skipped.some(
      (s) => s.id === 'element-fit' && s.reason === 'not-computable',
    );
    const spec = nameRegistry.modules.find((m) => m.id === 'element-fit');
    const p = (spec
      ? resolveParams(spec.params, nameSelection.value.params['element-fit'])
      : {}) as unknown as ElementFitParams;
    const chart = nameChart.value;
    if (!skipped || p.mode !== 'coverage' || !chart) return null;
    const fp = fitParamsOf(p);
    if (fp.wFuyi + fp.wSeason + fp.wLack + fp.wManual === 0) {
      return <p class="muted small">{t(L, 'nameFitAllOff')}</p>;
    }
    const silent = silentSources(chart, fp);
    if (silent.length === 0) return null;
    const label = {
      fuyi: 'nameFitSourceFuyi',
      season: 'nameFitSourceSeason',
      lack: 'nameFitSourceLack',
      manual: 'nameFitSourceManual',
    } as const;
    return (
      <p class="muted small">
        {fmt(t(L, 'nameFitSilent'), {
          sources: silent.map((k) => t(L, label[k])).join(L === 'zh' ? '、' : ', '),
        })}
      </p>
    );
  }
  const out = rec(fit.out);
  const w = rec(out.weights);
  const on = rec(fit.in.sources);
  const units = list(out.units);
  const names = (v: unknown): string =>
    list(v)
      .map((e) => elementName(L, e))
      .join(L === 'zh' ? '、' : ', ') || t(L, 'nameNoneWord');
  return (
    <div class="name-weights">
      <h3 class="small">{t(L, 'nameWeightsTitle')}</h3>
      <table class="name-weight-table">
        <thead>
          <tr>
            <th>
              <span class="sr-only">{t(L, 'familyRowHead')}</span>
            </th>
            {ELEMENT_VARS.map((v, e) => (
              <th key={v} scope="col" style={{ color: `var(--${v})` }}>
                {elementName(L, e)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SOURCE_ROWS.filter(([k]) => num(on[k]) > 0).map(([k, key]) => (
            <tr key={k}>
              <th scope="row">{t(L, key)}</th>
              {list(w[k]).map((x, e) => (
                <td key={ELEMENT_VARS[e]}>{x.toFixed(2)}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">{t(L, 'nameWeightsSum')}</th>
            {list(w.total).map((x, e) => (
              <td key={ELEMENT_VARS[e]}>
                <strong>{x.toFixed(2)}</strong>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t(L, 'nameWeightsName')}</th>
            {units.map((x, e) => (
              <td key={ELEMENT_VARS[e]}>{x > 0 ? x.toFixed(x % 1 === 0 ? 0 : 1) : '–'}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p class="muted small">
        {fmt(t(L, 'nameWeightsCover'), {
          covered: names(out.covered),
          missing: names(out.missing),
        })}
      </p>
    </div>
  );
}

/** What real names say about the whole given name: that it exists, how many carry it, and a warning when it is the other sex's. */
function WholeName({ evidence }: { evidence: NameEvidence }) {
  const L = lang.value;
  if (evidence.kind === 'off') {
    return (
      <p class="muted small">
        <button type="button" onClick={checkWholeName}>
          {t(L, 'nameWholeCheck')}
        </button>
      </p>
    );
  }
  if (evidence.kind === 'loading') return <p class="muted small">{t(L, 'nameWholeLoading')}</p>;
  const { given } = evidence;
  if (evidence.kind === 'none') {
    return (
      <p class="muted small" title={t(L, 'nameWholeTip')}>
        {fmt(t(L, 'nameWholeNone'), { given })}
      </p>
    );
  }
  const { use, against } = evidence;
  return (
    <>
      {against && (
        <p class="note warn name-against">
          {fmt(t(L, against === 'boy' ? 'nameWholeAgainstBoy' : 'nameWholeAgainstGirl'), {
            given,
          })}
        </p>
      )}
      <p class="muted small" title={t(L, 'nameWholeTip')}>
        {fmt(t(L, use.g >= 0 ? 'nameWholeSeenMen' : 'nameWholeSeenWomen'), {
          given,
          n: use.n,
          share: Math.round(50 + Math.abs(use.g) / 2),
        })}
      </p>
    </>
  );
}

export function NameResult() {
  const L = lang.value;
  const view = nameView.value;
  if (view.kind !== 'ok') return null;
  const { ctx, report } = view;
  const wuge = nameSelection.value.enabled.includes('wuge');
  const evidence = nameEvidence.value;
  return (
    <section class="card">
      <h2>{t(L, 'nameResultTitle')}</h2>
      <div class="name-total">
        {report.total === null ? (
          <span class="muted">{t(L, 'nameTotalNone')}</span>
        ) : (
          <>
            <span
              class="name-total-num"
              title={fmt(t(L, 'nameTotalExact'), { score: report.total.toFixed(1) })}
            >
              {headlineScore(report.total)}
            </span>
            <span class="muted">/ 100</span>
            <span class="name-band">{t(L, BAND_KEYS[scoreBand(report.total)])}</span>
            <ShortlistStar name={nameInput.value} />
          </>
        )}
      </div>
      {report.capped && <p class="note warn">{fmt(t(L, 'nameCapped'), { cap: VETO_CAP })}</p>}
      {evidence && <WholeName evidence={evidence} />}
      <Chars ctx={ctx} />
      <Modules report={report} />
      <NumeralCounts />
      <NameWeights report={report} />
      {report.flags.length > 0 && (
        <ul class="name-flags">
          {report.flags.map((f) => (
            <li key={`${f.id}-${(f.chars ?? []).join(',')}-${String(f.data?.grid ?? '')}`}>
              {flagText(L, f)}
            </li>
          ))}
        </ul>
      )}
      {report.skipped.length > 0 && (
        <p class="muted small">
          {t(L, 'nameSkipTitle')}:{' '}
          {report.skipped
            .map(
              (s) =>
                `${moduleKey(s.id) ? t(L, moduleKey(s.id) as MessageKey) : s.id} (${t(L, skipKey(s.reason))})`,
            )
            .join('; ')}
        </p>
      )}
      {wuge && <p class="muted small">{t(L, 'nameNumerologyNote')}</p>}
      <details>
        <summary class="muted small">{t(L, 'nameReceiptTitle')}</summary>
        <ol class="receipt">
          {report.trace.map((s, i) => (
            <li key={i}>{explainNameStep(L, s)}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}
