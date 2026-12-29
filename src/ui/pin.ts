// The pinned result that later calculation changes are compared with.
import { signal } from '@preact/signals';

export interface Snapshot {
  pillars: string[]; // year, month, day, hour; '' while the hour is unknown
  elements: number[];
  strength: number | null;
}

export const pinned = signal<Snapshot | null>(null);
