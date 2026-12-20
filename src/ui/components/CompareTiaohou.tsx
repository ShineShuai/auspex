// Owner: Dev A. The seasonal regulation (调候) of the chart in three views, side by side: the simplified method of the
// app, the 穷通宝鉴 table of the app, and a second edition of the book. Facts and counts; nothing here feeds a score.
import { branchChar, stemChar, stemElement } from '../../engine/ganzhi';
import {
  agreement,
  compareTiaohou,
  type Presence,
  simplifiedScale,
} from '../../engine/lunar/tiaohouCompare';
import type { PillarKey } from '../../engine/sensitivity';
import { fmt, t } from '../../i18n';
import { elementName, pillarName } from '../../i18n/glossary';
import { analysis } from '../chartState';
import { lang } from '../state';
import './compare.css';

/** The five elements as one character each: the scale has twelve narrow columns. */
const ELEMENT_CHAR = ['木', '火', '土', '金', '水'] as const;
const sep = (L: 'zh' | 'en'): string => (L === 'zh' ? '、' : ', ');
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

function presenceText(L: 'zh' | 'en', p: Presence, branches: Record<string, number>): string {
  const name = (k: PillarKey): string => pillarName(L, k).toLowerCase();
  const parts: string[] = [];
  if (p.dayMaster) parts.push(t(L, 'tiaohouSelf'));
  if (p.revealed.length > 0) {
    const where = p.revealed.map(name).join(L === 'zh' ? '、' : ' and ');
    parts.push(fmt(t(L, 'tiaohouRevealed'), { where }));
  }
  for (const h of p.hidden) {
    parts.push(
      fmt(t(L, 'tiaohouHidden'), {
        pillar: name(h.pillar),
        branch: branchChar(branches[h.pillar] ?? 0),
        n: Math.round(h.weight * 100),
      }),
    );
  }
  return parts.length > 0 ? parts.join('; ') : t(L, 'tiaohouAbsent');
}

/** The seasonal regulation of the chart of the Chart page, three ways. */
export function CompareTiaohou() {
  const L = lang.value;
  const a = analysis.value;
  if (a.status !== 'ok') {
    return (
      <div>
        <h2>{t(L, 'tiaohouTitle')}</h2>
        <p class="muted">{t(L, 'compareNeedsBirth')}</p>
      </div>
    );
  }
  const pillars = a.result.pillars;
  const view = compareTiaohou(pillars, a.hourKnown);
  const stats = agreement();
  const scale = simplifiedScale();
  const el = (stem: number) => elementName(L, stemElement(stem));
  const stemText = (stem: number) => `${stemChar(stem)} (${el(stem)})`;
  const stemList = (list: number[]) => list.map(stemText).join(sep(L));
  const elements = (list: number[]) =>
    list.length > 0 ? list.map((e) => elementName(L, e)).join(sep(L)) : t(L, 'tiaohouNothing');
  const branches = {
    year: pillars.year.branch,
    month: pillars.month.branch,
    day: pillars.day.branch,
    hour: pillars.hour.branch,
  };
  const monthChar = branchChar(view.monthBranch);
  const first = (list: number[]) => (list[0] === undefined ? '–' : stemText(list[0]));

  return (
    <div class="tiaohou">
      <h2>{t(L, 'tiaohouTitle')}</h2>
      <p class="muted small">
        {fmt(t(L, 'tiaohouIntro'), { month: monthChar, dm: stemText(view.dayStem) })}
      </p>

      <h3>{t(L, 'tiaohouSimpleTitle')}</h3>
      <p class="small">{t(L, 'tiaohouSimpleRule')}</p>
      <div class="scroll">
        <table class="compare-table tiaohou-scale">
          <tbody>
            <tr>
              <th scope="row">{t(L, 'tiaohouRowMonth')}</th>
              {scale.map((m) => (
                <td key={m.branch} class={m.branch === view.monthBranch ? 'cell-on' : ''}>
                  {branchChar(m.branch)}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t(L, 'tiaohouRowTemp')}</th>
              {scale.map((m) => (
                <td key={m.branch} class={m.branch === view.monthBranch ? 'cell-on' : ''}>
                  {signed(m.temperature)}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t(L, 'tiaohouRowAsks')}</th>
              {scale.map((m) => (
                <td key={m.branch} class={m.branch === view.monthBranch ? 'cell-on' : ''}>
                  {m.needs.length > 0 ? ELEMENT_CHAR[m.needs[0] as number] : '·'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        {fmt(t(L, 'tiaohouSimpleResult'), {
          month: monthChar,
          t: signed(view.temperature),
          what: elements(view.simplifiedNeeds),
        })}
      </p>

      <h3>{t(L, 'tiaohouTableTitle')}</h3>
      <p class="muted small">{t(L, 'tiaohouTableNote')}</p>
      <div class="scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{t(L, 'tiaohouColRank')}</th>
              <th>{t(L, 'tiaohouColStem')}</th>
              <th>{t(L, 'tiaohouColChart')}</th>
            </tr>
          </thead>
          <tbody>
            {view.table.map((row, i) => (
              <tr key={row.stem}>
                <th scope="row">{i + 1}</th>
                <td class="cell-big">{stemText(row.stem)}</td>
                <td>{presenceText(L, row.presence, branches)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{t(L, 'tiaohouEditionTitle')}</h3>
      <p>{fmt(t(L, 'tiaohouEditionStems'), { stems: stemList(view.edition) })}</p>
      <p class={view.firstDiffers ? 'diff-note' : ''}>
        {view.firstDiffers
          ? fmt(t(L, 'tiaohouEditionDiffers'), {
              table: first(view.table.map((r) => r.stem)),
              edition: first(view.edition),
              n: stats.differing.length,
            })
          : t(L, 'tiaohouEditionAgrees')}
      </p>
      {view.note && <p class="small">{fmt(t(L, 'tiaohouEditionNote'), { note: view.note[L] })}</p>}
      {view.inferred && <p class="small">{t(L, 'tiaohouEditionInferred')}</p>}
      <p class="muted small">{t(L, 'tiaohouEditionCaveat')}</p>

      <h3>{t(L, 'tiaohouSummaryTitle')}</h3>
      <div class="scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{t(L, 'tiaohouSummaryMethod')}</th>
              <th>{t(L, 'tiaohouSummaryFirst')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t(L, 'tiaohouSummarySimple')}</th>
              <td>{elements(view.simplifiedNeeds)}</td>
            </tr>
            <tr>
              <th scope="row">{t(L, 'tiaohouSummaryTable')}</th>
              <td>{first(view.table.map((r) => r.stem))}</td>
            </tr>
            <tr>
              <th scope="row">{t(L, 'tiaohouSummaryEdition')}</th>
              <td class={view.firstDiffers ? 'diff' : ''}>{first(view.edition)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted small">
        {fmt(t(L, 'tiaohouStats'), {
          speaks: stats.speaks,
          silent: stats.silent,
          agreeTable: stats.agreeTable,
          agreeEdition: stats.agreeEdition,
        })}
      </p>
    </div>
  );
}
