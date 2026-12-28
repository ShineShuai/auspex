import type { Analysis } from '../../engine/analysis';
import {
  branchRelations,
  type Ok,
  pooledShares,
  sharesOf,
  type Who,
  zodiacOf,
} from '../../engine/compareFamily';
import { branchChar, stemChar, stemElement } from '../../engine/ganzhi';
import { evaluate } from '../../engine/modules';
import type { TallyValue } from '../../engine/modules/tally';
import { PILLAR_KEYS } from '../../engine/sensitivity';
import { fmt, type MessageKey, t } from '../../i18n';
import { fmtOffset, fmtUtc } from '../../i18n/explain';
import { elementName, pillarName, relationKindName } from '../../i18n/glossary';
import { analysis, analyzeBirth, modules, rules } from '../chartState';
import {
  addParent,
  type Parent,
  parentPicks,
  parents,
  removeParent,
  updateParent,
  zodiacBasis,
} from '../compareState';
import { lang } from '../state';
import { CompareBirthForm } from './CompareBirthForm';
import { briefOf, PersonBody } from './PersonBody';

const WHO_KEYS = {
  child: { long: 'familyChild', short: 'familyShortChild' },
  father: { long: 'familyFather', short: 'familyShortFather' },
  mother: { long: 'familyMother', short: 'familyShortMother' },
} as const satisfies Record<Who, { long: MessageKey; short: MessageKey }>;

const ERRORS = {
  date: 'errDate',
  time: 'errTime',
  tz: 'errTz',
  lon: 'errLon',
} as const satisfies Record<string, MessageKey>;

export function tallyOf(a: Ok): TallyValue | null {
  const ev = evaluate(
    { pillars: a.result.pillars, hourKnown: a.hourKnown },
    { enabled: ['tally'], params: { tally: modules.value.params.tally ?? {} } },
  );
  return (ev.results.tally?.value as TallyValue | undefined) ?? null;
}

function ParentSection({ who }: { who: Parent }) {
  const L = lang.value;
  const b = parents.value[who];
  const key = WHO_KEYS[who];
  if (!b) {
    return (
      <button type="button" onClick={() => addParent(who)}>
        {t(L, who === 'father' ? 'familyAddFather' : 'familyAddMother')}
      </button>
    );
  }
  const a = analyzeBirth(b, rules.value, parentPicks.value[who]);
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
              name={`pick-${who}`}
              checked={parentPicks.value[who] === i}
              onChange={() => {
                parentPicks.value = { ...parentPicks.value, [who]: i };
              }}
            />
            {fmt(t(L, 'resolveOption'), { offset: fmtOffset(a.localMs - c), utc: fmtUtc(c) })}
          </label>
        ))}
      </div>
    );
  }
  return (
    <fieldset class="family-person">
      <legend>{fmt(t(L, 'familyParentOf'), { who: t(L, key.short) })}</legend>
      <PersonBody
        brief={briefOf(b, L === 'zh')}
        complete={a.status === 'ok'}
        onRemove={() => removeParent(who)}
      >
        <CompareBirthForm value={b} onChange={(patch) => updateParent(who, patch)} />
      </PersonBody>
      {status}
    </fieldset>
  );
}

export function CompareFamily() {
  const L = lang.value;
  const child = analysis.value;

  const sections = (
    <>
      <p class="muted small">{t(L, 'familyIntro')}</p>
      <p class="muted small">{t(L, 'familyPrivacy')}</p>
      <ParentSection who="father" />
      <ParentSection who="mother" />
    </>
  );
  // The three slots below keep a fixed position in every state, so the parent forms are never
  // unmounted (and lose focus) when the table appears or goes away.
  const needsBirth =
    child.status !== 'ok' ? <p class="muted">{t(L, 'familyNeedsBirth')}</p> : null;

  const people: { who: Who; a: Ok }[] = [];
  if (child.status === 'ok') people.push({ who: 'child', a: child });
  for (const who of ['father', 'mother'] as const) {
    const b = parents.value[who];
    const a: Analysis | null = b ? analyzeBirth(b, rules.value, parentPicks.value[who]) : null;
    if (a?.status === 'ok' && child.status === 'ok') people.push({ who, a });
  }
  const results = people.length > 1 ? <FamilyResults people={people} /> : null;
  return (
    <>
      {needsBirth}
      {sections}
      {results}
    </>
  );
}

function FamilyResults({ people }: { people: { who: Who; a: Ok }[] }) {
  const L = lang.value;
  const animals = t(L, 'familyZodiacNames').split(',');
  const animal = (b: number | null): string => (b === null ? '–' : (animals[b] ?? '–'));
  const rows = people.map((p) => ({ ...p, tally: tallyOf(p.a), zodiac: zodiacOf(p.a) }));
  const tallies = rows.flatMap((r) => (r.tally ? [r.tally] : []));
  const pooled = tallies.length > 1 ? pooledShares(tallies) : null;
  const basis = zodiacBasis.value;
  const branchOf = (r: (typeof rows)[number]): number =>
    basis === 'spring' ? (r.zodiac.spring ?? r.zodiac.lichun) : r.zodiac.lichun;
  const relations = branchRelations(rows.map((r) => ({ who: r.who, branch: branchOf(r) })));
  const differs = rows.some(
    (r) => r.zodiac.spring !== null && r.zodiac.spring !== r.zodiac.lichun,
  );

  return (
    <>
      <div class="scroll">
        <table class="compare-table family-table">
          <thead>
            <tr>
              <th>
                <span class="sr-only">{t(L, 'familyRowHead')}</span>
              </th>
              {rows.map((r) => (
                <th key={r.who}>{t(L, WHO_KEYS[r.who].long)}</th>
              ))}
              {pooled && <th>{t(L, 'familyTotal')}</th>}
            </tr>
          </thead>
          <tbody>
            {PILLAR_KEYS.map((k) => (
              <tr key={k}>
                <th scope="row">{pillarName(L, k)}</th>
                {rows.map((r) => (
                  <td key={r.who} class="cell-big">
                    {k === 'hour' && !r.a.hourKnown
                      ? '–'
                      : `${stemChar(r.a.result.pillars[k].stem)}${branchChar(r.a.result.pillars[k].branch)}`}
                  </td>
                ))}
                {pooled && <td />}
              </tr>
            ))}
            <tr>
              <th scope="row">{t(L, 'familyDayMaster')}</th>
              {rows.map((r) => (
                <td key={r.who}>
                  {stemChar(r.a.result.pillars.day.stem)}{' '}
                  {elementName(L, stemElement(r.a.result.pillars.day.stem))}
                </td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'familyZodiacLichun')}</th>
              {rows.map((r) => (
                <td key={r.who}>{animal(r.zodiac.lichun)}</td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row">{t(L, 'familyZodiacSpring')}</th>
              {rows.map((r) => (
                <td key={r.who} class={r.zodiac.spring !== r.zodiac.lichun ? 'diff' : ''}>
                  {animal(r.zodiac.spring)}
                </td>
              ))}
              {pooled && <td />}
            </tr>
            <tr>
              <th scope="row" colSpan={rows.length + (pooled ? 2 : 1)}>
                {t(L, 'familyElements')}
              </th>
            </tr>
            {[0, 1, 2, 3, 4].map((e) => (
              <tr key={e}>
                <th scope="row">{elementName(L, e)}</th>
                {rows.map((r) => (
                  <td key={r.who}>{r.tally ? `${sharesOf(r.tally)[e]?.toFixed(0)}%` : '–'}</td>
                ))}
                {pooled && <td>{`${pooled[e]?.toFixed(0)}%`}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {differs && <p class="muted small">{t(L, 'familyZodiacDiffers')}</p>}
      <h3>{t(L, 'familyRelations')}</h3>
      <label class="inline">
        {t(L, 'familyBasis')}
        <select
          value={basis}
          onChange={(e) => {
            zodiacBasis.value = e.currentTarget.value === 'spring' ? 'spring' : 'lichun';
          }}
        >
          <option value="lichun">{t(L, 'familyBasisLichun')}</option>
          <option value="spring">{t(L, 'familyBasisSpring')}</option>
        </select>
      </label>
      {relations.length === 0 ? (
        <p class="muted small">{t(L, 'familyNoRelations')}</p>
      ) : (
        <ul class="relations">
          {relations.map((rel) => (
            <li key={`${rel.kind}-${rel.who.join('')}`}>
              <strong>{relationKindName(L, rel.kind)}</strong>{' '}
              {rel.branches.map((b) => `${animal(b)}${branchChar(b)}`).join(' · ')}
              {rel.element !== undefined && ` → ${elementName(L, rel.element)}`}{' '}
              <span class="muted small">
                ({rel.who.map((w) => t(L, WHO_KEYS[w].short)).join(' – ')})
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
