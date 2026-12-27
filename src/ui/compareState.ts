import { signal } from '@preact/signals';
import { type BirthInput, birth } from './chartState';
import { when } from './codec';
import { isDraftBirth, isPick } from './draftBirth';
import { persist } from './profilesState';

// Compare page state. The relatives' births are saved with the profile (`persist`), never in share links.

/**
 * Parents' births for the family view. Saved with the profile, deliberately not part of share links.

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
persist('parents', parents, when(isPair(isDraftBirth)));
persist('parentPicks', parentPicks, when(isPair(isPick)));
persist(
  'zodiacBasis',
  zodiacBasis,
  when((x) => x === 'lichun' || x === 'spring'),
);

/**
 * The partner's birth for the partner view (合婚). Saved with the profile, deliberately not part of
 * share links.
 */
export const partner = signal<BirthInput | null>(null);
/** The reading chosen for a skipped or repeated clock time. */
export const partnerPick = signal<number | undefined>(undefined);

/** A new partner starts with an empty date and an unknown hour: nothing is assumed. */
export function addPartner(): void {
  const c = birth.value;
  partner.value = {
    date: '',
    time: '12:00',
    hourKnown: false,
    gender: '',
    placeId: c.placeId,
    lon: c.lon,
    tz: c.tz,
  };
}

export function updatePartner(patch: Partial<BirthInput>): void {
  const current = partner.value;
  if (!current) return;
  partner.value = { ...current, ...patch };
  partnerPick.value = undefined; // a new input invalidates a reading
}

export function removePartner(): void {
  partner.value = null;
  partnerPick.value = undefined;
}

persist('partner', partner, when(isDraftBirth));
persist('partnerPick', partnerPick, when(isPick));
