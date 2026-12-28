import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { placeById } from '../../data/places';
import { t } from '../../i18n';
import type { BirthInput } from '../chartState';
import { lang } from '../state';
import { cityLabel } from './PlaceSearch';

/** The birth of a person in one line: the date, the time when it is known, the place. */
export function briefOf(b: BirthInput, zh: boolean): string {
  if (b.date === '') return t(zh ? 'zh' : 'en', 'familyBriefEmpty');
  const place = placeById(b.placeId);
  const where = place
    ? zh
      ? place.zh
      : place.en
    : (cityLabel(b.placeId, zh) ?? t(zh ? 'zh' : 'en', 'placeCustom'));
  return [b.date, b.hourKnown ? b.time : '', where].filter(Boolean).join(' · ');
}

const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 675px)').matches;

/**
 * The body of a person's block on the Family and Partner tabs: the form and the buttons, in a `details` whose summary is the
 * birth in one line. A person who is being entered starts open. A person whose chart is complete already (it came back
 * with the profile) starts closed on a phone, where two forms of 500 px each pushed the table a screen down, and open on a
 * wide screen, which has the room. The state is the browser's own: the page never opens or closes it by itself while
 * the person types (the form below would jump). "Done" folds it from the bottom of the form, where the last field is.
 */
export function PersonBody({
  brief,
  complete,
  onRemove,
  children,
}: {
  brief: string;
  complete: boolean;
  onRemove: () => void;
  children: ComponentChildren;
}) {
  const L = lang.value;
  const [open] = useState(() => !(complete && narrow()));
  const box = useRef<HTMLDetailsElement>(null);
  const fold = () => {
    if (!box.current) return;
    box.current.open = false;
    box.current.querySelector('summary')?.focus(); // the focus follows the fold: the field that had it is gone
  };
  return (
    <details class="family-person-body" ref={box} open={open}>
      <summary>{brief}</summary>
      {children}
      <div class="actions">
        {complete && (
          <button type="button" onClick={fold}>
            {t(L, 'familyDone')}
          </button>
        )}
        <button type="button" onClick={onRemove}>
          {t(L, 'familyRemove')}
        </button>
      </div>
    </details>
  );
}
