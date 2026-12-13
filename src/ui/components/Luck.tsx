import { BRANCH_ELEMENT, branchChar, stemChar, stemElement } from '../../engine/ganzhi';
import type { Interaction, LuckValue } from '../../engine/modules';
import { fmt, t } from '../../i18n';
import { elementName, memberName, relationKindName } from '../../i18n/glossary';
import { lang } from '../state';
import './luck.css';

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

export function Luck({ v }: { v: LuckValue }) {
  const L = lang.value;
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
      {v.approximate && <span class="badge warn">{t(L, 'luckApprox')}</span>}
      <ol class="luck">
        {v.periods.map((p) => (
          <li key={p.index}>
            <ColoredPillar stem={p.pillar.stem} branch={p.pillar.branch} />{' '}
            <span>
              {p.startYear}–{p.endYear}
            </span>
            {' · '}
            <span class="muted">{fmt(t(L, 'luckAge'), { a: p.ageFrom, b: p.ageTo })}</span>
            {p.interactions.length > 0 && (
              <div>
                <Interactions items={p.interactions} />
              </div>
            )}
            <details>
              <summary class="muted small">{t(L, 'luckAnnual')}</summary>
              <ul class="small annual">
                {p.annual.map((y) => (
                  <li key={y.year}>
                    {y.year} <ColoredPillar stem={y.pillar.stem} branch={y.pillar.branch} />{' '}
                    <Interactions items={y.interactions} />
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

/** Shown when the luck module is enabled but cannot run (no gender and no chosen direction). */
export function LuckHint() {
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'luckTitle')}</h2>
      <p class="muted">{t(L, 'luckNeedGender')}</p>
    </section>
  );
}
