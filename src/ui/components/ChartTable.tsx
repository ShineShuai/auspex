import { BRANCH_ELEMENT, branchChar, ELEMENTS, stemChar, stemElement } from '../../engine/ganzhi';
import type { Pillars } from '../../engine/pillars';
import type { PillarKey } from '../../engine/sensitivity';
import { HIDDEN_STEMS, TEN_GODS, tenGodIndex } from '../../engine/stems';
import { fmt, type Lang, t } from '../../i18n';
import { elementName, pillarName, tenGodEnglish } from '../../i18n/glossary';
import { pinned } from '../pin';
import { lang } from '../state';

const KEYS: readonly PillarKey[] = ['year', 'month', 'day', 'hour'];

interface Props {
  pillars: Pillars;
  hourKnown: boolean;
  uncertain: readonly PillarKey[];
}

/** A ten god in Chinese, followed by its English name in English. */
const godName = (L: Lang, g: number): string =>
  L === 'en' ? `${TEN_GODS[g]} ${tenGodEnglish(g)}` : (TEN_GODS[g] ?? '');

function Stem({ stem, dm }: { stem: number; dm: number }) {
  const L = lang.value;
  const g = tenGodIndex(dm, stem);
  return (
    <span class="stem-line" style={{ color: `var(--${ELEMENTS[stemElement(stem)]})` }}>
      {stemChar(stem)}
      <small class="muted">{godName(L, g)}</small>
    </span>
  );
}

export function ChartTable({ pillars, hourKnown, uncertain }: Props) {
  const L = lang.value;
  const dm = pillars.day.stem;
  return (
    <section class="card chart-pillars">
      <h2>{t(L, 'chartTitle')}</h2>
      <div class="pillars">
        {KEYS.map((k, i) => {
          const p = pillars[k];
          const hidden = k === 'hour' && !hourKnown;
          const elStem = ELEMENTS[stemElement(p.stem)];
          const elBranch = ELEMENTS[BRANCH_ELEMENT[p.branch] ?? 0];
          const was = pinned.value?.pillars[i];
          const now = hidden ? '' : stemChar(p.stem) + branchChar(p.branch);
          const mark = was !== undefined && was !== now ? ' changed' : '';
          return (
            <div key={k} class={`pcol${k === 'day' ? ' dm' : ''}${hidden ? ' off' : ''}${mark}`}>
              <div class="muted small">{pillarName(L, k)}</div>
              <div class="muted small">
                {k === 'day'
                  ? t(L, 'dayMaster')
                  : hidden
                    ? ''
                    : godName(L, tenGodIndex(dm, p.stem))}
              </div>
              {hidden ? (
                <div class="big-char muted">?</div>
              ) : (
                <>
                  <div class="big-char" style={{ color: `var(--${elStem})` }}>
                    {stemChar(p.stem)}
                  </div>
                  <div class="big-char" style={{ color: `var(--${elBranch})` }}>
                    {branchChar(p.branch)}
                  </div>
                  <div class="muted small">
                    {elementName(L, stemElement(p.stem))} /{' '}
                    {elementName(L, BRANCH_ELEMENT[p.branch] ?? 0)}
                  </div>
                  <div class="hidden-stems" title={t(L, 'hiddenStems')}>
                    {(HIDDEN_STEMS[p.branch] ?? []).map((s) => (
                      <Stem key={s} stem={s} dm={dm} />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {!hourKnown && uncertain.length > 0 && (
        <p class="muted small">
          {fmt(t(L, 'uncertainNote'), { list: uncertain.map((k) => pillarName(L, k)).join(', ') })}
        </p>
      )}
    </section>
  );
}
