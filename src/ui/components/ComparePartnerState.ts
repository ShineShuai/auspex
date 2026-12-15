import { signal } from '@preact/signals';
import { type BirthInput, birth } from '../chartState';

/**
 * The partner's birth for the partner view (合婚). Page state only: deliberately not part of share links
 * and not stored (it is personal data of another person). Owner: Dev A.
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
