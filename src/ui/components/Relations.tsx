import { branchChar, stemChar } from '../../engine/ganzhi';
import type { Relation } from '../../engine/modules';
import type { Pillars } from '../../engine/pillars';
import { t } from '../../i18n';
import { elementName, memberName, relationKindName } from '../../i18n/glossary';
import { lang } from '../state';
import './relations.css';

const NAMES = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

export function Relations({ relations, pillars }: { relations: Relation[]; pillars: Pillars }) {
  const L = lang.value;
  const charOf = (m: Relation['members'][number]): string => {
    const p = pillars[m.pillar];
    return m.part === 'stem' ? stemChar(p.stem) : branchChar(p.branch);
  };
  return (
    <section class="card">
      <h2>{t(L, 'relTitle')}</h2>
      {relations.length === 0 ? (
        <p class="muted">{t(L, 'relNone')}</p>
      ) : (
        <ul class="relations">
          {relations.map((r) => (
            <li key={`${r.kind}-${r.members.map((m) => `${m.pillar}${m.part}`).join('-')}`}>
              <strong>{relationKindName(L, r.kind)}</strong>{' '}
              {r.members.map((m) => `${memberName(L, m.pillar, m.part)} ${charOf(m)}`).join(' · ')}
              {r.element !== null && (
                <span class="chip" style={{ borderColor: `var(--${NAMES[r.element]})` }}>
                  → {elementName(L, r.element)}
                </span>
              )}{' '}
              <span class="muted small">{t(L, r.adjacent ? 'relAdjacent' : 'relDistant')}</span>
            </li>
          ))}
        </ul>
      )}
      <p class="muted small">{t(L, 'relNote')}</p>
    </section>
  );
}
