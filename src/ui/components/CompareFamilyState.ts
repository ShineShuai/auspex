import { signal } from '@preact/signals';
import { type BirthInput, birth } from '../chartState';
import { isDraftBirth, isPick } from '../draftBirth';
import { persist } from '../profilesState';

/**
 * Parents' births for the family view. Saved with the profile, deliberately not part of share links.
 * Owner: Dev A.
 */
export type Parent = 'father' | 'mother';

export const compareMode = signal<'rules' | 'luck' | 'family' | 'partner' | 'hours' | 'tiaohou'>(
  'rules',
);
export const parents = signal<Record<Parent, BirthInput | null>>({ father: null, mother: null });
/** The reading chosen for a skipped or repeated clock time, per parent. */
export const parentPicks = signal<Record<Parent, number | undefined>>({
  father: undefined,
  mother: undefined,
});
/** Which zodiac the relations are computed on. */
export const zodiacBasis = signal<'lichun' | 'spring'>('lichun');

/** A new parent starts with an empty date and an unknown hour: nothing is assumed. */
export function addParent(who: Parent): void {
  const c = birth.value;
  parents.value = {
    ...parents.value,
    [who]: {
      date: '',
      time: '12:00',
      hourKnown: false,
      gender: who === 'father' ? 'm' : 'f',
      placeId: c.placeId,
      lon: c.lon,
      tz: c.tz,
    },
  };
}

export function updateParent(who: Parent, patch: Partial<BirthInput>): void {
  const current = parents.value[who];
  if (!current) return;
  parents.value = { ...parents.value, [who]: { ...current, ...patch } };
  parentPicks.value = { ...parentPicks.value, [who]: undefined }; // a new input invalidates a reading
}

export function removeParent(who: Parent): void {
  parents.value = { ...parents.value, [who]: null };
  parentPicks.value = { ...parentPicks.value, [who]: undefined };
}

const isPair = (ok: (x: unknown) => boolean) => (x: unknown) => {
  const p = x as Partial<Record<Parent, unknown>> | null;
  return typeof p === 'object' && p !== null && ok(p.father) && ok(p.mother);
};
persist('parents', parents, isPair(isDraftBirth));
persist('parentPicks', parentPicks, isPair(isPick));
persist('zodiacBasis', zodiacBasis, (x) => x === 'lichun' || x === 'spring');
