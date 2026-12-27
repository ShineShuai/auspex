import type { ReadingChoices } from '../../engine/name';
import { isRecord } from '../../engine/share';
import { when } from '../codec';
import { persist } from '../profilesState';
import { parseSuggestOptions } from './codecs';
import { avoidText, readingChoices, suggestGender, suggestLive, suggestOptions } from './inputs';

// Saved per profile.
persist(
  'avoid',
  avoidText,
  when((x) => typeof x === 'string'),
);
persist('suggestOptions', suggestOptions, parseSuggestOptions);
persist(
  'suggestGender',
  suggestGender,
  when((x) => x === 'auto' || x === 'boy' || x === 'girl' || x === 'any'),
);
persist('readings', readingChoices, (x) =>
  isRecord(x)
    ? (Object.fromEntries(
        Object.entries(x).filter(([, reading]) => typeof reading === 'string'),
      ) as ReadingChoices)
    : undefined,
);
persist(
  'suggestLive',
  suggestLive,
  when((x) => typeof x === 'boolean'),
);
