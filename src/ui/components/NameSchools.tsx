/** What every school says about each character of the name. */
import {
  AUTO_ORDER,
  type ElementScheme,
  type NameChar,
  type NameContext,
  SCHOOLS,
  type School,
} from '../../engine/name';
import { fmt, type Lang, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { lang } from '../state';
import { optionKey } from './NameLabels';

const ELEMENT_VARS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

export function schoolName(L: Lang, school: School): string {
  const key = optionKey('element-fit', 'scheme', school);
  return key ? t(L, key) : school;
}

/** The schools of `auto` first, in their order, then the others. */
const ROWS: readonly School[] = [
  ...AUTO_ORDER,
  ...SCHOOLS.filter((school) => !AUTO_ORDER.includes(school)),
];

/** The school whose value counts for this character: what `auto` takes, or the chosen school. */
function usedSchool(ctx: NameContext, c: NameChar, scheme: ElementScheme): School | null {
  const order: readonly School[] =
    scheme === 'auto' ? AUTO_ORDER : SCHOOLS.filter((school) => school === scheme);
  const hasValue = (school: School) => ctx.table.school(c.ch, school, c.record?.pinyin).length > 0;
  return order.find(hasValue) ?? null;
}

export function NameSchools({ ctx, scheme }: { ctx: NameContext; scheme: ElementScheme }) {
  const L = lang.value;
  const used = ctx.chars.map((c) => usedSchool(ctx, c, scheme));
  const order = AUTO_ORDER.map((school) => schoolName(L, school)).join(' → ');
  return (
    <details open>
      <summary class="muted small">{t(L, 'nameSchoolsTitle')}</summary>
      <table class="name-schools">
        <thead>
          <tr>
            <td />
            {ctx.chars.map((c, i) => (
              <th scope="col" key={`${c.ch}${i}`}>
                {c.ch}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((school) => (
            <tr key={school} class={school === scheme ? 'chosen' : undefined}>
              <th scope="row">
                {scheme === 'auto' && AUTO_ORDER.includes(school)
                  ? `${AUTO_ORDER.indexOf(school) + 1}. `
                  : ''}
                {schoolName(L, school)}
              </th>
              {ctx.chars.map((c, i) => {
                const elements = ctx.table.school(c.ch, school, c.record?.pinyin);
                return (
                  <td key={`${c.ch}${i}`} class={used[i] === school ? 'used' : undefined}>
                    {elements.length === 0 && <span class="muted">—</span>}
                    {elements.map((e) => (
                      <span key={e} style={{ color: `var(--${ELEMENT_VARS[e]})` }}>
                        {elementName(L, e)}
                      </span>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {(scheme === 'auto' || SCHOOLS.some((school) => school === scheme)) && (
        <p class="muted small">
          {scheme === 'auto'
            ? fmt(t(L, 'nameSchoolsAutoNote'), { order })
            : t(L, 'nameSchoolsOneNote')}
        </p>
      )}
      <p class="muted small">{t(L, 'nameSchoolsOneSource')}</p>
    </details>
  );
}
