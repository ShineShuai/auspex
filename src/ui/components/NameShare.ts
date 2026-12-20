/**
 * The name as the share link sees it: the signal and its share hook, in a file of their own.
 *
 * Share links apply (and collect) the name on every route, so the hook must exist from the first
 * load. The rest of the name state (engine, scoring, character data) is heavy and lives in
 * `nameState.ts`, which loads together with the name page; this file stays small and eager.
 * Keep it free of imports from `engine/name` and `nameState` (`test/unit/name-lazy.test.ts`).
 */
import { signal } from '@preact/signals';
import type { NameInput } from '../../engine/name/types';
import { registerShareHook } from '../shareHooks';

export const nameInput = signal<NameInput>({ surname: '李', given: '沐宸' });

// The name travels only when the user opts into personal data.
registerShareHook({
  collect: ({ includeBirth }) => {
    const { surname, given } = nameInput.value;
    return includeBirth && surname !== '' && given !== ''
      ? { name: { surname, given } }
      : undefined;
  },
  apply: (state) => {
    if (state.name) nameInput.value = { surname: state.name.surname, given: state.name.given };
  },
});
