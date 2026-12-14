import { resolveParams } from '../../engine/modules';
import type {
  ElementInfo,
  ElementScheme,
  Flag,
  NameContext,
  ScoreReport,
} from '../../engine/name';
import { nameRegistry, VETO_CAP } from '../../engine/name';
import { fmt, type Lang, type MessageKey, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { chooseReading, nameSelection, nameView } from '../nameState';
import { lang } from '../state';
import { explainNameStep } from './NameExplain';
import { flagKey, keyOf, moduleKey, partKey, skipKey } from './NameLabels';
import { NameSchools, schoolName } from './NameSchools';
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
                {fmt(t(L, 'nameShare'), { weight: Math.round(m.share * 100) })}
              </td>
              <td class="name-parts">
                {m.parts.map((p) => {
                  const k = partKey(p.id);
                  const text = k ? t(L, k) : p.id.startsWith('char:') ? p.id.slice(5) : p.id;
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

export function NameResult() {
  const L = lang.value;
  const view = nameView.value;
  if (view.kind !== 'ok') return null;
  const { ctx, report } = view;
  const wuge = nameSelection.value.enabled.includes('wuge');
  return (
    <section class="card">
      <h2>{t(L, 'nameResultTitle')}</h2>
      <div class="name-total">
        {report.total === null ? (
          <span class="muted">{t(L, 'nameTotalNone')}</span>
        ) : (
          <>
            <span class="name-total-num">{report.total.toFixed(1)}</span>
            <span class="muted">/ 100</span>
          </>
        )}
      </div>
      {report.capped && <p class="badge warn">{fmt(t(L, 'nameCapped'), { cap: VETO_CAP })}</p>}
      <Chars ctx={ctx} />
      <Modules report={report} />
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
