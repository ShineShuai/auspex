import { useState } from 'preact/hooks';
import {
  EARLY_CALENDAR_END_YEAR,
  formatDateText,
  lunarTextToSolarText,
  lunarYear,
  parseDateText,
  solarTextToLunarText,
} from '../../engine/lunar';
import { fmt, t } from '../../i18n';
import { type BirthInput, birth, updateBirth } from '../chartState';
import { lang } from '../state';
import './input-lunar.css';

const DEFAULT_LUNAR = { y: 2026, m: 1, d: 1 };
const names = (L: 'zh' | 'en', key: 'lunarMonthNames' | 'lunarDayNames'): string[] =>
  t(L, key).split(',');

/** Length (29 or 30) of a lunar month, or 30 when the year is outside the calendar. */
function monthLength(year: number, month: number, leap: boolean): number {
  const m = lunarYear(year)?.months.find((x) => x.number === month && x.leap === leap);
  return m?.length ?? 30;
}

export interface DateFieldProps {
  b: BirthInput;
  update: (patch: Partial<BirthInput>) => void;
}

/** The chart's date field: the global birth. */
export function DateField() {
  return <DateFieldFor b={birth.value} update={updateBirth} />;
}

/** The calendar selector plus the date field of the chosen calendar, for any birth. */
export function DateFieldFor({ b, update }: DateFieldProps) {
  const L = lang.value;
  const isLunar = b.calendar === 'lunar';
  // The lunar year field shows what is typed, so it can be emptied and retyped; the date follows only while
  // the text is a whole year of one to four digits, and the field shows the date's year again on blur.
  const [yearDraft, setYearDraft] = useState<string | null>(null);
  const parts = parseDateText(b.date) ?? {
    y: DEFAULT_LUNAR.y,
    m: DEFAULT_LUNAR.m,
    d: DEFAULT_LUNAR.d,
  };
  const leapMonth = lunarYear(parts.y)?.leapMonth ?? 0;

  const setCalendar = (next: 'solar' | 'lunar') => {
    if (next === (isLunar ? 'lunar' : 'solar')) return;
    if (next === 'lunar') {
      const l = solarTextToLunarText(b.date);
      update(l ? { calendar: 'lunar', date: l.date, leap: l.leap } : { calendar: 'lunar' });
    } else {
      const s = lunarTextToSolarText(b.date, b.leap === true);
      update(s ? { calendar: 'solar', date: s, leap: false } : { calendar: 'solar', leap: false });
    }
  };

  /** Change one lunar field; the day and the leap flag are kept valid for the new year and month. */
  const setLunar = (patch: Partial<{ y: number; m: number; d: number; leap: boolean }>) => {
    const y = patch.y ?? parts.y;
    const m = Math.min(12, Math.max(1, patch.m ?? parts.m));
    const canLeap = lunarYear(y)?.leapMonth === m;
    const leap = canLeap && (patch.leap ?? b.leap === true);
    const d = Math.min(patch.d ?? parts.d, monthLength(y, m, leap));
    update({ date: formatDateText(y, m, d), leap });
  };

  const solarText = isLunar ? lunarTextToSolarText(b.date, b.leap === true) : b.date;
  const solarYear = solarText ? (parseDateText(solarText)?.y ?? 0) : 0;
  const lunarOfSolar = isLunar ? null : solarTextToLunarText(b.date);
  const early = solarYear > 0 && solarYear < EARLY_CALENDAR_END_YEAR;

  const monthNames = names(L, 'lunarMonthNames');
  const dayNames = names(L, 'lunarDayNames');
  const lunarShow = (l: { date: string; leap: boolean }): string => {
    const p = parseDateText(l.date);
    if (!p) return '';
    return fmt(t(L, 'lunarShow'), {
      year: p.y,
      month: monthNames[p.m - 1] ?? p.m,
      day: dayNames[p.d - 1] ?? p.d,
      leap: l.leap ? t(L, 'lunarLeapMark') : '',
    } as Record<string, string | number>);
  };

  return (
    <>
      <label>
        {t(L, 'calendarLabel')}
        <select
          value={isLunar ? 'lunar' : 'solar'}
          onChange={(e) => setCalendar(e.currentTarget.value === 'lunar' ? 'lunar' : 'solar')}
        >
          <option value="solar">{t(L, 'calSolar')}</option>
          <option value="lunar">{t(L, 'calLunar')}</option>
        </select>
      </label>
      {isLunar ? (
        <div class="lunar-field">
          <label>
            {t(L, 'lunarYear')}
            <input
              type="number"
              min="1899"
              max="2100"
              value={yearDraft ?? String(parts.y)}
              onInput={(e) => {
                const text = e.currentTarget.value;
                setYearDraft(text);
                const y = Number(text);
                if (text.trim() !== '' && Number.isInteger(y) && y >= 1 && y <= 9999)
                  setLunar({ y });
              }}
              onBlur={() => setYearDraft(null)}
            />
          </label>
          <label>
            {t(L, 'lunarMonth')}
            <select
              value={parts.m}
              onChange={(e) => setLunar({ m: Number(e.currentTarget.value) })}
            >
              {monthNames.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label class="inline">
            <input
              type="checkbox"
              checked={b.leap === true}
              disabled={leapMonth !== parts.m}
              onChange={(e) => setLunar({ leap: e.currentTarget.checked })}
            />
            {t(L, 'lunarLeap')}
          </label>
          <label>
            {t(L, 'lunarDay')}
            <select
              value={parts.d}
              onChange={(e) => setLunar({ d: Number(e.currentTarget.value) })}
            >
              {dayNames.slice(0, monthLength(parts.y, parts.m, b.leap === true)).map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p class="muted small lunar-note">
            {solarText ? fmt(t(L, 'lunarAsSolar'), { date: solarText }) : t(L, 'lunarInvalid')}
          </p>
        </div>
      ) : (
        <>
          <label>
            {t(L, 'fieldDate')}
            <input
              type="date"
              value={b.date}
              onInput={(e) => update({ date: e.currentTarget.value })}
            />
          </label>
          {lunarOfSolar ? (
            <p class="muted small">{lunarShow(lunarOfSolar)}</p>
          ) : (
            parseDateText(b.date) && <p class="muted small">{t(L, 'lunarOutside')}</p>
          )}
        </>
      )}
      {early && <p class="muted small">{t(L, 'lunarEarly')}</p>}
    </>
  );
}
