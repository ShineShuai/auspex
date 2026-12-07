import type { TallyValue } from '../../engine/modules';
import { fmt, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import { lang } from '../state';

const NAMES = ['wood', 'fire', 'earth', 'metal', 'water'] as const;
const RAD = Math.PI / 180;
const point = (i: number, v: number): string => {
  const a = (-90 + 72 * i) * RAD;
  return `${(100 + 70 * v * Math.cos(a)).toFixed(1)},${(100 + 70 * v * Math.sin(a)).toFixed(1)}`;
};

export function Elements({ tally }: { tally: TallyValue }) {
  const L = lang.value;
  const max = Math.max(...tally.raw, ...tally.weighted, 1);
  const poly = (values: number[]): string => values.map((v, i) => point(i, v / max)).join(' ');
  return (
    <section class="card">
      <h2>{t(L, 'elementsTitle')}</h2>
      <svg viewBox="0 0 200 200" class="radar" role="img" aria-label={t(L, 'elementsTitle')}>
        <polygon points={poly([max, max, max, max, max])} fill="none" stroke="var(--border)" />
        <polygon points={poly(tally.raw)} fill="none" stroke="var(--muted)" stroke-dasharray="3" />
        <polygon
          points={poly(tally.weighted)}
          fill="var(--accent)"
          fill-opacity="0.25"
          stroke="var(--accent)"
        />
        {NAMES.map((n, i) => {
          const [x, y] = point(i, 1.2).split(',');
          return (
            <text
              key={n}
              x={x}
              y={y}
              text-anchor="middle"
              dominant-baseline="middle"
              font-size="13"
              fill={`var(--${n})`}
            >
              {elementName(L, i)}
            </text>
          );
        })}
      </svg>
      <div class="bars">
        {NAMES.map((n, i) => {
          const pct = (100 * (tally.weighted[i] ?? 0)) / tally.total;
          return (
            <div key={n} class="barrow">
              <span style={{ color: `var(--${n})` }}>{elementName(L, i)}</span>
              <div class="bar">
                <i style={{ width: `${pct}%`, background: `var(--${n})` }} />
              </div>
              <span>{pct.toFixed(0)}%</span>
            </div>
          );
        })}
      </div>
      <p class="muted small">
        {tally.pillars === 3 ? fmt(t(L, 'elementsNoteSix'), {}) : t(L, 'elementsNote')}
      </p>
    </section>
  );
}
