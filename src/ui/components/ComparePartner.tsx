import { type Ok, pooledShares, sharesOf, zodiacOf } from '../../engine/compareFamily';
import {
  crossRelations,
  dayMasterGods,
  missingElements,
  type PartnerChart,
  spousePalace,
} from '../../engine/comparePartner';
import { branchChar, stemChar, stemElement } from '../../engine/ganzhi';
import type { FuyiValue } from '../../engine/modules';
import { PILLAR_KEYS } from '../../engine/sensitivity';
import { TEN_GODS } from '../../engine/stems';
import { fmt, type MessageKey, t } from '../../i18n';
import { fmtOffset, fmtUtc } from '../../i18n/explain';
import {
  elementName,
  memberName,
  pillarName,
  relationKindName,
  tenGodEnglish,
} from '../../i18n/glossary';
import { analysis, analyzeBirth, evaluateFor, halfCombine, rules } from '../chartState';
import { addPartner, partner, partnerPick, removePartner, updatePartner } from '../compareState';
import { lang } from '../state';
import { CompareBirthForm } from './CompareBirthForm';
import { tallyOf } from './CompareFamily';
import { briefOf, PersonBody } from './PersonBody';

const ERRORS = {
  date: 'errDate',
  time: 'errTime',
  tz: 'errTz',
  lon: 'errLon',
} as const satisfies Record<string, MessageKey>;

const chartOf = (a: Ok): PartnerChart => ({ pillars: a.result.pillars, hourKnown: a.hourKnown });

function PartnerSection() {
  const L = lang.value;
  const b = partner.value;
  if (!b) {
    return (
      <button type="button" onClick={addPartner}>
        {t(L, 'partnerAdd')}
      </button>
    );
  }
  const a = analyzeBirth(b, rules.value, partnerPick.value);
  let status: preact.ComponentChildren = null;
  if (a.status === 'invalid') {
    status = (
      <p class="muted small">{b.date === '' ? t(L, 'familyPending') : t(L, ERRORS[a.reason])}</p>
    );
  } else if (a.status === 'range') {
    status = <p class="muted small error">{t(L, 'errRange')}</p>;
  } else if (a.status === 'gap' || a.status === 'ambiguous') {
    status = (
      <div>
        <p class="small">{t(L, a.status === 'gap' ? 'resolveGap' : 'resolveOverlap')}</p>
        {a.candidates.map((c, i) => (
          <label class="inline" key={c}>
            <input
              type="radio"
              name="pick-partner"
              checked={partnerPick.value === i}
              onChange={() => {
                partnerPick.value = i;
              }}
            />
            {fmt(t(L, 'resolveOption'), { offset: fmtOffset(a.localMs - c), utc: fmtUtc(c) })}
          </label>
        ))}
      </div>
    );
  }
  return (
    <fieldset class="family-person partner-person">
      <legend>{t(L, 'partnerLegend')}</legend>
      <PersonBody
        brief={briefOf(b, L === 'zh')}
        complete={a.status === 'ok'}
        onRemove={removePartner}
      >
        <CompareBirthForm value={b} onChange={updatePartner} />
      </PersonBody>
      {status}
    </fieldset>
  );
}

/** The partner view of the compare route: the chart against a partner's. Facts only. */
export function ComparePartner() {
  const L = lang.value;
  const me = analysis.value;
  const b = partner.value;
  const other = b ? analyzeBirth(b, rules.value, partnerPick.value) : null;
  // Three slots in a fixed order: the partner's form is never unmounted (and loses focus) when the
  // results appear or go away.
  return (
    <>
      {me.status !== 'ok' ? <p class="muted">{t(L, 'partnerNeedsBirth')}</p> : null}
      <p class="muted small">{t(L, 'partnerIntro')}</p>
      <p class="muted small">{t(L, 'partnerPrivacy')}</p>
      <PartnerSection />
      {me.status === 'ok' && other?.status === 'ok' ? (
        <PartnerResults me={me} other={other} />
      ) : null}
    </>
  );
}

function PartnerResults({ me, other }: { me: Ok; other: Ok }) {
  const L = lang.value;
  const animals = t(L, 'familyZodiacNames').split(',');
  const animal = (n: number | null): string => (n === null ? '–' : (animals[n] ?? '–'));
  const people = [me, other];
  const rows = people.map((a) => {
    const ev = evaluateFor(a);
    return {
      a,
      tally: tallyOf(a),
      zodiac: zodiacOf(a),
      fuyi: (ev.results.fuyi?.value as FuyiValue | undefined) ?? null,
    };
  });
  const [mine, theirs] = rows;
  if (!mine || !theirs) return null;
  const tallies = rows.flatMap((r) => (r.tally ? [r.tally] : []));
  const pooled = tallies.length === 2 ? pooledShares(tallies) : null;
  const shares = rows.map((r) => (r.tally ? sharesOf(r.tally) : null));

  const charts = [chartOf(me), chartOf(other)] as const;
  const rels = crossRelations(charts[0], charts[1], halfCombine.value);
  const spouse = spousePalace(charts[0], charts[1]);
  const gods = dayMasterGods(charts[0], charts[1]);
  const god = (i: number): string =>
    L === 'en' ? `${TEN_GODS[i]} ${tenGodEnglish(i)}` : (TEN_GODS[i] ?? '');
  const names = (es: number[]): string =>
    es.length === 0 ? t(L, 'partnerNone') : es.map((e) => elementName(L, e)).join(', ');
  const shareList = (useful: number[] | undefined, of: number[] | null): string =>
    !useful || !of || useful.length === 0
      ? '–'
      : useful.map((e) => `${elementName(L, e)} ${of[e]?.toFixed(0)}%`).join(', ');
  const your = (w: {
    pillar: Parameters<typeof memberName>[1];
    part: 'stem' | 'branch';
  }): string =>
    fmt(t(L, 'partnerYour'), {
      what:
        L === 'en'
          ? memberName(L, w.pillar, w.part).toLowerCase()
          : memberName(L, w.pillar, w.part),
    });
  const relText = (i: (typeof rels)[number]['interactions'][number]): string =>
    `${relationKindName(L, i.kind)}: ${i.with.map(your).join(', ')}${i.element === null ? '' : ` → ${elementName(L, i.element)}`}`;
  const pillarText = (c: PartnerChart, k: (typeof PILLAR_KEYS)[number]): string =>
    `${stemChar(c.pillars[k].stem)}${branchChar(c.pillars[k].branch)}`;

  return (
    <>
      <div class="scroll">
        <table class="compare-table family-table partner-table">
          <thead>
            <tr>
              <th>
                <span class="sr-only">{t(L, 'familyRowHead')}</span>
              </th>
              <th>{t(L, 'partnerYou')}</th>
              <th>{t(L, 'partnerOther')}</th>
              {pooled && <th>{t(L, 'partnerTogether')}</th>}
            </tr>
          </thead>
          <tbody>
            {PILLAR_KEYS.map((k) => (
              <tr key={k}>
                <th scope="row">{pillarName(L, k)}</th>
                {charts.map((c, n) => (
                  <td key={n === 0 ? 'me' : 'other'} class="cell-big">
                    {k === 'hour' && !c.hourKnown ? '–' : pillarText(c, k)}
                  </td>
                ))}
                {pooled && <td />}
              </tr>
            ))}
            <tr>
              <th scope="row">{t(L, 'familyDayMaster')}</th>
              {charts.map((c, n) => (
                <td key={n === 0 ? 'me' : 'other'}>
                  {stemChar(c.pillars.day.stem)} {elementName(L, stemElement(c.pillars.day.stem))}
                </td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'familyZodiacLichun')}</th>
              {rows.map((r, n) => (
                <td key={n === 0 ? 'me' : 'other'}>{animal(r.zodiac.lichun)}</td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'familyZodiacSpring')}</th>
              {rows.map((r, n) => (
                <td
                  key={n === 0 ? 'me' : 'other'}
                  class={r.zodiac.spring !== r.zodiac.lichun ? 'diff' : ''}
                >
                  {animal(r.zodiac.spring)}
                </td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'compareRowUseful')}</th>
              {rows.map((r, n) => (
                <td key={n === 0 ? 'me' : 'other'}>{r.fuyi ? names(r.fuyi.useful) : '–'}</td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'partnerMissing')}</th>
              {shares.map((s, n) => (
                <td key={n === 0 ? 'me' : 'other'}>{s ? names(missingElements(s)) : '–'}</td>
              ))}
              {pooled && <td>{names(missingElements(pooled))}</td>}
            </tr>
            <tr>
              <th scope="row" colSpan={pooled ? 4 : 3}>
                {t(L, 'familyElements')}
              </th>
            </tr>
            {[0, 1, 2, 3, 4].map((e) => (
              <tr key={e}>
                <th scope="row">{elementName(L, e)}</th>
                {shares.map((s, n) => (
                  <td key={n === 0 ? 'me' : 'other'}>{s ? `${s[e]?.toFixed(0)}%` : '–'}</td>
                ))}
                {pooled && <td>{`${pooled[e]?.toFixed(0)}%`}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="small">
        {fmt(t(L, 'partnerGods'), {
          mine: stemChar(charts[0].pillars.day.stem),
          theirs: stemChar(charts[1].pillars.day.stem),
          godA: god(gods.otherSeenBySelf),
          godB: god(gods.selfSeenByOther),
        })}
      </p>
      <p class="small">
        {fmt(t(L, 'partnerUsefulInOther'), {
          list: shareList(mine.fuyi?.useful, shares[1] ?? null),
        })}
      </p>
      <p class="small">
        {fmt(t(L, 'partnerUsefulInSelf'), {
          list: shareList(theirs.fuyi?.useful, shares[0] ?? null),
        })}
      </p>
      <h3>{t(L, 'partnerSpouse')}</h3>
      {spouse.length === 0 ? (
        <p class="muted small">{t(L, 'partnerSpouseNone')}</p>
      ) : (
        <p class="small">{spouse.map(relText).join('; ')}</p>
      )}
      <h3>{t(L, 'partnerRelations')}</h3>
      <p class="muted small">{t(L, 'partnerRelationsNote')}</p>
      {rels.length === 0 ? (
        <p class="muted small">{t(L, 'partnerNoRelations')}</p>
      ) : (
        <ul class="relations partner-relations">
          {rels.map((r) => (
            <li key={r.slot}>
              <strong>
                {fmt(t(L, 'partnerPillarOf'), {
                  pillar: L === 'en' ? pillarName(L, r.slot).toLowerCase() : pillarName(L, r.slot),
                })}{' '}
                {pillarText(charts[1], r.slot)}
              </strong>
              <div class="small">{r.interactions.map(relText).join('; ')}</div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
