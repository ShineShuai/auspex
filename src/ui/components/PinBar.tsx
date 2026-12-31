// Pin a result, change a calculation setting, and see what moved.
import { branchChar, stemChar } from '../../engine/ganzhi';
import type { StrengthValue } from '../../engine/modules/strength';
import type { TallyValue } from '../../engine/modules/tally';
import { type Lang, t } from '../../i18n';
import { elementName, pillarName } from '../../i18n/glossary';
import { contextOf } from '../cards';
import { analysis } from '../chartState';
import { pinned, type Snapshot } from '../pin';
import { lang } from '../state';

const KEYS = ['year', 'month', 'day', 'hour'] as const;

export function snapshot(): Snapshot | null {
  const a = analysis.value;
  if (a.status !== 'ok') return null;
  const { val } = contextOf(a);
  const p = a.result.pillars;
  const strength = val<StrengthValue>('strength');
  return {
    pillars: KEYS.map((k) =>
      k === 'hour' && !a.hourKnown ? '' : stemChar(p[k].stem) + branchChar(p[k].branch),
    ),
    elements: (val<TallyValue>('tally')?.weighted ?? []).map((n) => Number(n.toFixed(1))),
    strength: strength ? Math.round(strength.score) : null,
  };
}

export function differences(L: Lang, was: Snapshot, now: Snapshot): string[] {
  const out: string[] = [];
  const add = (label: string, a: string | number | null | undefined, b: typeof a) => {
    if (a !== b) out.push(`${label}: ${a === '' || a == null ? '–' : a} → ${b ?? '–'}`);
  };
  for (const [i, k] of KEYS.entries()) add(pillarName(L, k), was.pillars[i], now.pillars[i]);
  for (const [i, n] of now.elements.entries()) add(elementName(L, i), was.elements[i], n);
  add(t(L, 'pinStrength'), was.strength, now.strength);
  return out;
}

interface Props {
  open: boolean;
  onToggle: () => void;
}

export function PinBar({ open, onToggle }: Props) {
  const L = lang.value;
  const now = snapshot();
  const was = pinned.value;
  const changes = was && now ? differences(L, was, now) : [];
  return (
    <div class="card pin-bar no-print">
      <div class="actions">
        <button
          type="button"
          class="calc-toggle"
          aria-expanded={open}
          aria-controls="calc-panel"
          onClick={onToggle}
        >
          {t(L, 'calcPanel')}
        </button>
        <button
          type="button"
          aria-pressed={was !== null}
          disabled={!now && !was}
          onClick={() => {
            pinned.value = was ? null : now;
          }}
        >
          {t(L, was ? 'unpinResult' : 'pinResult')}
        </button>
      </div>
      {was && now && (
        <output>
          {changes.length ? (
            <ul>
              {changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            t(L, 'pinSame')
          )}
        </output>
      )}
    </div>
  );
}
