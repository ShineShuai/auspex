/** What every school says about each character of the name. */
import { type ElementScheme, type NameContext, SCHOOLS, type School } from '../../engine/name';
import { type Lang, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { lang } from '../state';
import { optionKey } from './NameLabels';

const ELEMENT_VARS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

export function schoolName(L: Lang, school: School): string {
  const key = optionKey('element-fit', 'scheme', school);
  return key ? t(L, key) : school;
}

export function NameSchools({ ctx, scheme }: { ctx: NameContext; scheme: ElementScheme }) {
  const L = lang.value;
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
          {SCHOOLS.map((school) => (
            <tr key={school} class={school === scheme ? 'chosen' : undefined}>
              <th scope="row">{schoolName(L, school)}</th>
              {ctx.chars.map((c, i) => {
                const elements = ctx.table.school(c.ch, school, c.record?.pinyin);
                return (
                  <td key={`${c.ch}${i}`}>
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
    </details>
  );
}
