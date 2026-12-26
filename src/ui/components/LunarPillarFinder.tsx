import { useMemo, useState } from 'preact/hooks';
import {
  type Pillar,
  pillarFromIndex,
  pillarIndex,
  pillarName as pillarText,
} from '../../engine/ganzhi';
import { findBirths } from '../../engine/pillarFinder';
import { fmt, t } from '../../i18n';
import { pillarName } from '../../i18n/glossary';
import { analysis, birth, rules, updateBirth } from '../chartState';
import { lang } from '../state';

// Reverse lookup of the birth date from the four pillars (八字反推).
const JIAZI = Array.from({ length: 60 }, (_, i) => pillarFromIndex(i));
const KEYS = ['year', 'month', 'day', 'hour'] as const;
type Key = (typeof KEYS)[number];
type Choice = Record<Key, string>; // sexagenary index as text; '' = hour unknown

function initial(): Choice {
  const a = analysis.value;
  const idx = (p: Pillar): string => String(pillarIndex(p));
  if (a.status === 'ok') {
    const p = a.result.pillars;
    return {
      year: idx(p.year),
      month: idx(p.month),
      day: idx(p.day),
      hour: a.hourKnown ? idx(p.hour) : '',
    };
  }
  return { year: '0', month: '2', day: '0', hour: '' };
}

export function LunarPillarFinder() {
  const L = lang.value;
  const [open, setOpen] = useState(false);
  // Follows the chart until the user picks a pillar.
  const [edited, setEdited] = useState<Choice | null>(null);
  const choice = edited ?? initial();
  const b = birth.value;
  const r = rules.value;

  const result = useMemo(() => {
    if (!open) return null;
    const at = (k: Key): Pillar | undefined =>
      choice[k] === '' ? undefined : pillarFromIndex(Number(choice[k]));
    const [year, month, day, hour] = [at('year'), at('month'), at('day'), at('hour')];
    if (!year || !month || !day) return null;
    if (!Number.isFinite(b.lon) || b.tz === '') return null;
    try {
      return findBirths(
        { year, month, day, ...(hour ? { hour } : {}) },
        { lon: b.lon, tz: b.tz },
        r,
      );
    } catch {
      return null; // an unknown time zone
    }
    // by value: an untouched `choice` is a new object on every render
  }, [open, choice.year, choice.month, choice.day, choice.hour, b.lon, b.tz, r.solar, r.rollover]);

  const use = (date: string, time: string) =>
    updateBirth({ calendar: 'solar', leap: false, date, time, hourKnown: choice.hour !== '' });

  return (
    <details class="finder" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t(L, 'finderTitle')}</summary>
      <p class="muted small">{t(L, 'finderIntro')}</p>
      <div class="finder-pillars">
        {KEYS.map((k) => (
          <label key={k}>
            {pillarName(L, k)}
            <select
              value={choice[k]}
              onChange={(e) => setEdited({ ...choice, [k]: e.currentTarget.value })}
            >
              {k === 'hour' && <option value="">{t(L, 'finderHourUnknown')}</option>}
              {JIAZI.map((p, i) => (
                <option key={pillarText(p)} value={String(i)}>
                  {pillarText(p)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p class="muted small">{fmt(t(L, 'finderUses'), { lon: b.lon, tz: b.tz })}</p>
      {result?.impossible && (
        <p class="small error" role="alert">
          {t(L, result.impossible === 'month' ? 'finderMonthImpossible' : 'finderHourImpossible')}
        </p>
      )}
      {result && !result.impossible && result.matches.length === 0 && (
        <p class="muted small">{t(L, 'finderNone')}</p>
      )}
      {result && result.matches.length > 0 && (
        <>
          <p class="small">{fmt(t(L, 'finderCount'), { n: result.matches.length })}</p>
          <ul class="finder-results">
            {result.matches.map((m) => (
              <li key={m.from}>
                <span>{fmt(t(L, 'finderRange'), { from: m.from, to: m.to })}</span>
                {m.check === 'clock' && <span class="muted small"> {t(L, 'finderClock')}</span>}{' '}
                <button type="button" onClick={() => use(m.date, m.time)}>
                  {t(L, 'finderUse')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
