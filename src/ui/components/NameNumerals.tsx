import type { NumeralCount } from '../../engine/name';
import { fmt, t } from '../../i18n';
import { otherCount, typedNumerals } from '../nameState';
import { lang } from '../state';

const HOW = { value: 'nameNumeralsValue', written: 'nameNumeralsWritten' } as const;
const OTHER = { value: 'nameOtherValue', written: 'nameOtherWritten' } as const;

/** A listed name's score with its numerals counted the other way, beside the score that ranks it. */
export function OtherCount({ given }: { given: string }) {
  const other = otherCount(given);
  if (!other) return null;
  const score = other.total.toFixed(1);
  return <span class="muted small">{fmt(t(lang.value, OTHER[other.numerals]), { score })} </span>;
}

/** The typed name's five grids under both ways of counting a numeral. */
export function NumeralCounts() {
  const L = lang.value;
  const typed = typedNumerals.value;
  if (!typed) return null;
  type Counted = (typeof typed.counts)[number];

  const cell = (c: Counted, key: string): string => {
    const grids = (c.grids ?? {}) as Record<string, unknown>;
    const grade = (grids.grades as Record<string, string> | undefined)?.[key];
    const value = String(grids[key] ?? '-');
    return grade ? `${value} ${grade}` : value;
  };
  const rows: [string, (c: Counted) => string][] = [
    ['天格', (c) => cell(c, 'tian')],
    [t(L, 'namePartRen'), (c) => cell(c, 'ren')],
    [t(L, 'namePartDi'), (c) => cell(c, 'di')],
    [t(L, 'namePartWai'), (c) => cell(c, 'wai')],
    [t(L, 'namePartZong'), (c) => cell(c, 'zong')],
    [t(L, 'namePartSancai'), (c) => cell(c, 'sancai')],
    [t(L, 'nameNumeralsScore'), (c) => cell(c, 'score')],
    [t(L, 'nameNumeralsTotal'), (c) => c.total?.toFixed(1) ?? '-'],
  ];
  const heading = (numerals: NumeralCount): string => {
    const how = t(L, HOW[numerals]);
    return numerals === typed.used ? fmt(t(L, 'nameNumeralsUsed'), { how }) : how;
  };

  return (
    <div>
      <h3 class="small">{t(L, 'nameNumeralsTitle')}</h3>
      <table class="name-table">
        <thead>
          <tr>
            <th>
              <span class="sr-only">{t(L, 'familyRowHead')}</span>
            </th>
            {typed.counts.map((c) => (
              <th key={c.numerals} scope="col">
                {heading(c.numerals)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {typed.counts.map((c) => (
                <td key={c.numerals}>{value(c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted small">{t(L, 'nameNumeralsNote')}</p>
    </div>
  );
}
