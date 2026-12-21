import { BRANCHES } from '../../engine/ganzhi';
import { type ExtrasValue, NAYIN_ZH, STAGES_ZH } from '../../engine/modules';
import type { PillarKey } from '../../engine/sensitivity';
import { fmt, t } from '../../i18n';
import { nayinEnglish, pillarName, stageEnglish } from '../../i18n/glossary';
import { lang } from '../state';
import './extras.css';
import { ColoredPillar } from './Luck';

const KEYS: readonly PillarKey[] = ['year', 'month', 'day', 'hour'];
const EL = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

/** A name in Chinese, with its English gloss under it in English. */
function Named({ zh, en, element }: { zh: string; en: string; element?: number }) {
  const style = element === undefined ? undefined : { color: `var(--${EL[element]})` };
  return (
    <>
      <span lang="zh" style={style}>
        {zh}
      </span>
      {lang.value === 'en' ? <small class="muted gloss">{en}</small> : null}
    </>
  );
}

const branches = (pair: readonly number[]): string => pair.map((b) => BRANCHES.charAt(b)).join('');

export function Extras({ v, hourKnown }: { v: ExtrasValue; hourKnown: boolean }) {
  const L = lang.value;
  const none = t(L, 'extrasNone');
  const hits = (list: number[]): string =>
    list.length === 0 ? none : list.map((i) => pillarName(L, KEYS[i] ?? 'year')).join(', ');
  const dayVoid = v.pillars[2]?.void ?? [0, 0];
  const yearVoid = v.pillars[0]?.void ?? [0, 0];
  return (
    <section class="card">
      <h2>{t(L, 'extrasTitle')}</h2>
      <div class="extras-wrap">
        <table class="extras-table">
          <thead>
            <tr>
              <td />
              {KEYS.map((k) => (
                <th key={k} scope="col">
                  {pillarName(L, k)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t(L, 'extrasNayin')}</th>
              {v.pillars.map((p, i) => (
                <td key={KEYS[i]}>
                  {p ? (
                    <Named
                      zh={NAYIN_ZH[p.nayin] ?? ''}
                      en={nayinEnglish(p.nayin)}
                      element={p.element}
                    />
                  ) : (
                    '?'
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t(L, 'extrasStar')}</th>
              {v.pillars.map((p, i) => (
                <td key={KEYS[i]}>
                  {p ? (
                    <Named zh={STAGES_ZH[p.starStage] ?? ''} en={stageEnglish(p.starStage)} />
                  ) : (
                    '?'
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t(L, 'extrasOwn')}</th>
              {v.pillars.map((p, i) => (
                <td key={KEYS[i]}>
                  {p ? (
                    <Named zh={STAGES_ZH[p.ownStage] ?? ''} en={stageEnglish(p.ownStage)} />
                  ) : (
                    '?'
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t(L, 'extrasVoid')}</th>
              {v.pillars.map((p, i) => (
                <td key={KEYS[i]} lang="zh">
                  {p ? branches(p.void) : '?'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p class="small">
        {fmt(t(L, 'extrasVoidDay'), { branches: branches(dayVoid), hits: hits(v.voidIn.day) })}
        <br />
        {fmt(t(L, 'extrasVoidYear'), { branches: branches(yearVoid), hits: hits(v.voidIn.year) })}
      </p>
      <p class="extras-palaces small">
        <span>
          {t(L, 'extrasTaiyuan')} <ColoredPillar stem={v.taiyuan.stem} branch={v.taiyuan.branch} />
        </span>
        {v.minggong ? (
          <span>
            {t(L, 'extrasMinggong')}{' '}
            <ColoredPillar stem={v.minggong.stem} branch={v.minggong.branch} />
          </span>
        ) : (
          <span class="muted small">{hourKnown ? '' : t(L, 'extrasMinggongNeedsHour')}</span>
        )}
      </p>
      <p class="muted small">{t(L, 'extrasNote')}</p>
    </section>
  );
}
