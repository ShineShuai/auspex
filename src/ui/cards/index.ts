import type { CardDef } from './types';

const found = import.meta.glob<{ card?: CardDef }>('./*.tsx', { eager: true });

/** Every card file's `card` export, in page order. */
export const CARDS: readonly CardDef[] = Object.values(found)
  .flatMap((m) => (m.card ? [m.card] : []))
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
