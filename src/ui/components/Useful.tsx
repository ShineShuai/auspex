import { Fragment } from 'preact';
import { ELEMENTS, stemChar } from '../../engine/ganzhi';
import {
  CLASSIC_CELLS,
  classicCellName,
  disputedCells,
  type FuyiValue,
  ruledCells,
  type TiaohouValue,
} from '../../engine/modules';
import type { GodGroup, UsefulRank } from '../../engine/usefulRank';
import type { MessageKey } from '../../i18n';
import { fmt, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { lang } from '../state';

function Chips({ elements }: { elements: number[] }) {
  const L = lang.value;
  return (
    <span class="chips">
      {elements.map((e) => (
        <span
          key={e}
          class="chip"
          style={{ borderColor: `var(--${ELEMENTS[e]})`, color: `var(--${ELEMENTS[e]})` }}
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
          lo: fuyi.band[0],
          hi: fuyi.band[1],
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

/** How many cells of the table were compared with the edition, and how many are disputed. */
function Checked() {
  const L = lang.value;
  const n = disputedCells().length;
  const ruled = ruledCells().length;
  return (
    <p class="muted small">
      {fmt(t(L, 'usefulChecked'), {
        agree: CLASSIC_CELLS - n - ruled,
        ruled,
        cells: CLASSIC_CELLS,
        n,
      })}
    </p>
  );
}

/** The cell of this chart is one of the disputed ones: a badge with a tooltip, and the same in words. */
function Disputed({ tiaohou }: { tiaohou: TiaohouValue }) {
  const L = lang.value;
  const d = tiaohou.disputed;
  if (!d) return null;
  const names = (stems: number[]): string => stems.map(stemChar).join('');
  const cells = disputedCells()
    .map((c) => classicCellName(c.dayStem, c.monthBranch))
    .join('、');
  return (
    <p class="small">
      <span class="badge warn" title={t(L, 'usefulDisputedTip')}>
        {t(L, 'usefulDisputed')}
      </span>{' '}
      {fmt(t(L, 'usefulDisputedNote'), {
        cell: d.cell,
        table: names(tiaohou.classic.slice(0, 1)),
        edition: names(d.edition),
        cells,
      })}
      {d.note[L] !== '' && ` (${d.note[L]})`}
      {tiaohou.method === 'qiongtong' && <> {t(L, 'usefulDisputedEmpty')}</>}
    </p>
  );
}

const GOD_KEYS: Record<GodGroup, MessageKey> = {
  peer: 'godPeer',
  output: 'godOutput',
  wealth: 'godWealth',
  officer: 'godOfficer',
  resource: 'godResource',
};

/** The useful elements in order of use, and what decided the order. */
function Ranked({ rank }: { rank: UsefulRank }) {
  const L = lang.value;
  const first = rank.order.find((o) => o.present);
  // split first: `fmt` blanks a placeholder it has no value for
  const [before = '', after = ''] = t(L, 'usefulRank')
    .split('{order}')
    .map((part) => fmt(part, { cause: t(L, GOD_KEYS[rank.cause]) }));
  return (
    <p class="small">
      {before}
      {rank.order.map((o, i) => {
        const absent = o.present ? '' : `, ${t(L, 'usefulAbsent')}`;
        const label = `${t(L, GOD_KEYS[o.group])} (${elementName(L, o.element)}${absent})`;
        return (
          <Fragment key={o.group}>
            {i > 0 && ' → '}
            {o === first ? <strong>{label}</strong> : label}
          </Fragment>
        );
      })}
      {after}
    </p>
  );
}

export function Useful({
  fuyi,
  tiaohou,
  rank,
}: {
  fuyi: FuyiValue | null;
  tiaohou: TiaohouValue | null;
  rank?: UsefulRank | null;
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
          {rank && <Ranked rank={rank} />}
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
              {fmt(t(L, 'usefulClassic'), { stems: tiaohou.classic.map(stemChar).join('、') })}
              {tiaohou.method === 'qiongtong' && tiaohou.needs.length > 0 && (
                <>
                  <br />
                  {t(L, 'usefulClassicUsed')} <Chips elements={tiaohou.needs} />
                </>
              )}
              {tiaohou.method === 'qiongtong' &&
                tiaohou.needs.length === 0 &&
                tiaohou.revealed &&
                !tiaohou.disputed && (
                  <>
                    <br />
                    {fmt(t(L, 'usefulRevealed'), { stem: stemChar(tiaohou.classic[0] ?? 0) })}
                  </>
                )}
            </p>
          )}
          {tiaohou.classic.length > 0 && <Checked />}
          {tiaohou.disputed && <Disputed tiaohou={tiaohou} />}
        </div>
      )}
      {agree !== null && <p class="muted small">{t(L, agree ? 'usefulAgree' : 'usefulDiffer')}</p>}
    </section>
  );
}
