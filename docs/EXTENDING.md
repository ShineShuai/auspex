# Extending auspex: recipes

Everything below is covered by tests, so a wrong turn fails `npm test`. File ownership: `docs/ownership.json`.

## Add a message (zh and en)

Edit only your feature's file in `src/i18n/messages/` (`name.ts`, `luck.ts`, ...). Add the key to `en`; `zh` is typed
against it, so the build fails until you add the Chinese text. Keys must be unique across all files and have the same
`{placeholders}` in both languages (`test/unit/messages.test.ts`). To add a new feature file, also add it to the three
lists in `messages/index.ts` (the stubs for name, suggest, cities, lunar and compare already exist).

## Add a result card to the chart page

Create `src/ui/cards/<name>.tsx`:

```tsx
import type { CardDef } from './types';
export const card: CardDef = {
  id: 'my-card',
  order: 55, // existing: 10 table, 15 extras, 20 elements, 30 strength, 40 useful, 50 relations, 60 luck, 70 sensitivity, 90 receipt, 95 export
  render: ({ a, ev, val }) => {
    const v = val<MyValue>('my-module');
    return v ? <MyCard v={v} /> : null;
  },
};
```

It is discovered automatically (`import.meta.glob`): no shared file changes. Card ids must be unique.

A component that has a form and a result keeps the same tree shape in every state: give each part a fixed slot and
render `null` for an empty one. When the position of a form in the tree changes, Preact rebuilds it and the field
loses its focus and its text.

## Add an analysis module

Create `src/engine/modules/<name>.ts` with `defineModule({ id, kind: 'analysis', deps, params, run })`
(`params` are typed schemas: boolean, number with min/max/step, enum; values from links are clamped). Return `null`
when an input is missing. Register it in `modules/all.ts` and `modules/index.ts` (shared files: ask the integrator,
or use a hotfiles patch), add its message keys (`mod<Name>`, `param<Name><Param>`) and an `explain()` template for its
trace step id (`i18n/explain.ts`). Test against an independent oracle, then break the code on purpose once.

Name-score modules (Dev B) live in `src/engine/name/` with their own registry and do not touch `all.ts`.

## Add a page

The five routes have a page each in `src/ui/pages/`. Edit only your page's file. A new route needs `ROUTES`
(`state.ts`), `NAV_KEYS` (`app.tsx`), `PAGES` (`pages/index.ts`) and a message: shared files, so ask the integrator.

## Add a field to share links

1. Engine: a parser in `src/engine/share/<field>.ts` returning the value, `undefined` (absent) or `null` (invalid: the
   whole link is rejected); bound every string and array (links are untrusted input). Add the field to `SharedState` and
   `FIELD_PARSERS` in `share/index.ts` (frozen: announce it).
2. UI: in your feature's state file, call `registerShareHook({ collect, apply })` from `src/ui/shareHooks.ts`.
   `collect({ includeBirth })` returns your fields (read signals inside it; the link re-encodes when they change);
   honour `includeBirth` for personal data. `apply(state)` restores them. The share panel and the loader need no change.

## Add CSS

Put it next to the component (`components/<feature>.css`, imported by the component) and give classes a feature prefix
(`name-`, `suggest-`, `city-`, `lunar-`, `cmp-`). `src/ui/styles.css` holds only the base theme and layout.

## Add data and its generator

Generators are Python in `tools/` (deterministic output, no timestamps; deps pinned in `tools/requirements.txt`);
outputs are committed under `data/` with a provenance entry in `data/PROVENANCE.md`; verification is a TypeScript test
in `test/data/` (run by `npm run verify:data`) against an independent oracle, never against the generator itself.
