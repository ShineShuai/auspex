import { useState } from 'preact/hooks';
import {
  BRANCH_ELEMENT,
  branchChar,
  type Pillar,
  stemChar,
  stemElement,
} from '../../engine/ganzhi';
import { MONTHS_LAST_YEAR, monthlyPillars } from '../../engine/luckMonths';
import { type Day, type LuckNow, type LuckRelation, luckNow } from '../../engine/luckNow';
import type { Interaction, LuckValue } from '../../engine/modules';
import { fmt, type MessageKey, t } from '../../i18n';
import { elementName, memberName, relationKindName } from '../../i18n/glossary';
import { setModuleParam, updateBirth } from '../chartState';
import { lang } from '../state';

const NAMES = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

/** A pillar with each character in its element colour (the element name is also its title). */
export function ColoredPillar({ stem, branch }: { stem: number; branch: number }) {
  const L = lang.value;
  const se = stemElement(stem);
  const be = BRANCH_ELEMENT[branch] ?? 0;
  return (
    <span class="cp">
      <span style={{ color: `var(--${NAMES[se]})` }} title={elementName(L, se)}>
        {stemChar(stem)}
      </span>
      <span style={{ color: `var(--${NAMES[be]})` }} title={elementName(L, be)}>
        {branchChar(branch)}
      </span>
    </span>
  );
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** How a luck or annual pillar meets the natal chart, as short text: "Six clash: Month branch, Hour branch". */
export function Interactions({ items }: { items: Interaction[] }) {
  const L = lang.value;
  if (items.length === 0) return null;
  return (
    <span class="inter small">
      {items
        .map((i) => {
          const who = i.with.map((w) => memberName(L, w.pillar, w.part)).join(', ');
          const el = i.element === null ? '' : ` → ${elementName(L, i.element)}`;
          return `${relationKindName(L, i.kind)}: ${who}${el}`;
        })
        .join('; ')}
    </span>
  );
}

const JIE_KEYS = [
  'luckJie0',
  'luckJie1',
  'luckJie2',
  'luckJie3',
  'luckJie4',
  'luckJie5',
  'luckJie6',
  'luckJie7',
  'luckJie8',
  'luckJie9',
  'luckJie10',
  'luckJie11',
] as const satisfies readonly MessageKey[];

/** A unix-seconds instant as `YYYY-MM-DD HH:mm` on the Beijing clock (UTC+8, the almanac convention). */
function beijing(sec: number): string {
  const d = new Date((sec + 8 * 3600) * 1000);
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return `${day} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

const dayText = (d: Day): string => `${d.y}-${pad(d.m)}-${pad(d.d)}`;
const Now = () => <span class="now-badge">{t(lang.value, 'luckNowBadge')}</span>;

/** 流月 of one year: built only while the section is open (80 years would otherwise be 960 rows). */
function YearMonths({
  year,
  natal,
  half,
  nowMonth,
  defaultOpen,
}: {
  year: number;
  natal: readonly Pillar[];
  /** Report 半合 (the relations setting). */
  half: boolean;
  /** The index of the month in force, when this is the year in force. */
  nowMonth: number | null;
  defaultOpen: boolean;
}) {
  const L = lang.value;
  const [open, setOpen] = useState(defaultOpen);
  const months = open ? monthlyPillars(year, natal, half) : [];
  return (
    <details
      open={defaultOpen}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary class="muted small">{t(L, 'luckMonths')}</summary>
      {open ? <p class="muted small">{t(L, 'luckMonthsNote')}</p> : null}
      <ul class="small annual months">
        {months.map((m) => (
          <li key={m.index}>
            <span class="muted">
              {t(L, JIE_KEYS[m.index] ?? 'luckJie0')} {beijing(m.startSec)}
            </span>{' '}
            <ColoredPillar stem={m.pillar.stem} branch={m.pillar.branch} />{' '}
            {m.index === nowMonth ? <Now /> : null} <Interactions items={m.interactions} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** How a year's pillar meets the luck pillar in force: "Half combination: luck branch → Water". */
function WithLuck({ items }: { items: LuckRelation[] }) {
  const L = lang.value;
  return (
    <span class="inter small">
      {t(L, 'luckNowWithLuck')}{' '}
      {items
        .map((i) => {
          const who = i.parts.map((x) => t(L, x === 'stem' ? 'luckWithStem' : 'luckWithBranch'));
          const el = i.element === null ? '' : ` → ${elementName(L, i.element)}`;
          return `${relationKindName(L, i.kind)}: ${who.join(', ')}${el}`;
        })
        .join('; ')}
    </span>
  );
}

/** Where the chart stands today: the luck pillar in force, the year and the month. */
function NowBlock({ n, firstStart }: { n: LuckNow; firstStart: LuckValue['start'] }) {
  const L = lang.value;
  const period = n.period;
  const age = n.ageNow === null ? '–' : String(n.ageNow);
  return (
    <div class="luck-now">
      <h3>{fmt(t(L, 'luckNowTitle'), { date: dayText(n.today) })}</h3>
      <ul class="small">
        <li>
          {period ? (
            <>
              <span class="muted">{t(L, 'luckNowPeriod')}</span>{' '}
              <ColoredPillar stem={period.pillar.stem} branch={period.pillar.branch} />{' '}
              <span class="muted">
                {fmt(t(L, 'luckNowRange'), {
                  from: dayText({ y: period.start.y, m: period.start.mo, d: period.start.d }),
                  to: n.periodEnd ? dayText(n.periodEnd) : '',
                  age,
                })}
              </span>
              {period.interactions.length > 0 ? (
                <div>
                  <Interactions items={period.interactions} />
                </div>
              ) : null}
            </>
          ) : n.phase === 'after' ? (
            <span class="muted">
              {fmt(t(L, 'luckNowAfter'), { date: n.periodEnd ? dayText(n.periodEnd) : '' })}
            </span>
          ) : (
            <span class="muted">
              {fmt(t(L, 'luckNowBefore'), {
                date: dayText({ y: firstStart.y, m: firstStart.mo, d: firstStart.d }),
              })}{' '}
              {fmt(t(L, 'luckNowAge'), { age })}
            </span>
          )}
        </li>
        {n.year ? (
          <li>
            <span class="muted">{t(L, 'luckNowYear')}</span>{' '}
            <ColoredPillar stem={n.year.pillar.stem} branch={n.year.pillar.branch} />{' '}
            <span class="muted">
              {fmt(t(L, 'luckNowYearFrom'), {
                year: n.year.year,
                date: beijing(n.year.startSec).slice(0, 10),
              })}
            </span>
            {n.year.interactions.length > 0 ? (
              <div>
                <Interactions items={n.year.interactions} />
              </div>
            ) : null}
            {n.year.withLuck.length > 0 ? (
              <div>
                <WithLuck items={n.year.withLuck} />
              </div>
            ) : null}
          </li>
        ) : null}
        {n.month ? (
          <li>
            <span class="muted">{t(L, 'luckNowMonth')}</span>{' '}
            <ColoredPillar stem={n.month.pillar.stem} branch={n.month.pillar.branch} />{' '}
            <span class="muted">
              {t(L, JIE_KEYS[n.month.index] ?? 'luckJie0')} {beijing(n.month.startSec)}
            </span>
            {n.month.interactions.length > 0 ? (
              <div>
                <Interactions items={n.month.interactions} />
              </div>
            ) : null}
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/**
 * `natal` (year, month, day and, when known, hour) adds the monthly pillars under each annual pillar; with
 * `now` as well it adds where the chart stands at that moment and marks the pillar, year and month in force.
 */
export function Luck({
  v,
  natal,
  now,
}: {
  v: LuckValue;
  natal?: readonly Pillar[];
  now?: { ms: number; offsetMin: number };
}) {
  const L = lang.value;
  const n = natal && now ? luckNow(v, natal, now) : null;
  const a = v.startAge;
  const age =
    L === 'zh'
      ? `${a.years}岁${a.months}个月${a.days}天`
      : `${a.years} y ${a.months} m ${a.days} d`;
  const date = `${v.start.y}-${pad(v.start.mo)}-${pad(v.start.d)}`;
  return (
    <section class="card">
      <h2>{t(L, 'luckTitle')}</h2>
      <p>
        {fmt(t(L, 'luckStart'), {
          dir: t(L, v.forward ? 'luckForward' : 'luckReverse'),
          age,
          date,
        })}
      </p>
      {v.approximate && <p class="note warn">{t(L, 'luckApprox')}</p>}
      {n ? <NowBlock n={n} firstStart={v.start} /> : null}
      <ol class="luck">
        {v.periods.map((p) => (
          <li key={p.index}>
            <ColoredPillar stem={p.pillar.stem} branch={p.pillar.branch} />{' '}
            <span>
              {p.startYear}–{p.endYear}
            </span>
            {' · '}
            <span class="muted">{fmt(t(L, 'luckAge'), { a: p.ageFrom, b: p.ageTo })}</span>
            {' · '}
            <span class="muted">
              {fmt(t(L, 'luckFrom'), {
                date: `${p.start.y}-${pad(p.start.mo)}-${pad(p.start.d)}`,
              })}
            </span>{' '}
            {n?.period?.index === p.index ? <Now /> : null}
            {p.interactions.length > 0 && (
              <div>
                <Interactions items={p.interactions} />
              </div>
            )}
            <details open={p.annual.some((y) => y.year === n?.year?.year)}>
              <summary class="muted small">{t(L, 'luckAnnual')}</summary>
              <ul class="small annual">
                {p.annual.map((y) => (
                  <li key={y.year}>
                    {y.year} <ColoredPillar stem={y.pillar.stem} branch={y.pillar.branch} />{' '}
                    {y.year === n?.year?.year ? <Now /> : null}{' '}
                    <Interactions items={y.interactions} />
                    {natal && y.year <= MONTHS_LAST_YEAR ? (
                      <YearMonths
                        year={y.year}
                        natal={natal}
                        half={v.half}
                        nowMonth={y.year === n?.year?.year ? (n.month?.index ?? null) : null}
                        defaultOpen={y.year === n?.year?.year}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The two ways to let the luck pillars run: a gender (the field of the birth form) or a direction (the setting of the
 * luck module). Shown wherever the pillars are missing for lack of one of them.
 */
export function LuckChoice() {
  const L = lang.value;
  return (
    <>
      <fieldset class="choice">
        <legend class="muted small">{t(L, 'fieldGender')}</legend>
        <div class="actions">
          <button type="button" onClick={() => updateBirth({ gender: 'm' })}>
            {t(L, 'genderM')}
          </button>
          <button type="button" onClick={() => updateBirth({ gender: 'f' })}>
            {t(L, 'genderF')}
          </button>
        </div>
      </fieldset>
      <fieldset class="choice">
        <legend class="muted small">{t(L, 'paramLuckDirection')}</legend>
        <div class="actions">
          <button type="button" onClick={() => setModuleParam('luck', 'direction', 'forward')}>
            {t(L, 'optLuckDirectionForward')}
          </button>
          <button type="button" onClick={() => setModuleParam('luck', 'direction', 'reverse')}>
            {t(L, 'optLuckDirectionReverse')}
          </button>
        </div>
      </fieldset>
    </>
  );
}

/** Shown when the luck module is enabled but cannot run (no gender and no chosen direction). */
export function LuckHint() {
  const L = lang.value;
  return (
    <section class="card no-print">
      <h2>{t(L, 'luckTitle')}</h2>
      <p class="muted">{t(L, 'luckNeedGender')}</p>
      <LuckChoice />
    </section>
  );
}
