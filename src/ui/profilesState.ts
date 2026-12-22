/**
 * Saved profiles: named snapshots of everything the user typed, autosaved in this browser.
 * A feature opts in with `persist(key, signal, valid)`; lazy chunks may register late.
 * Partner and parents data are deliberately not persisted (the UI promises that).
 */
import { batch, effect, type Signal, signal } from '@preact/signals';
import { decodeShared, parseBirth, parseModules } from '../engine/share';
import { isRecord } from '../engine/share/util';
import { birth, modules, pick, rules } from './chartState';
import { nameInput } from './components/NameShare';
import { applyShared } from './shareHooks';

export interface SavedProfile {
  id: string;
  /** Empty: the UI derives a label from the name. */
  label: string;
  data: Record<string, unknown>;
}

const LIST_KEY = 'auspex.profiles.v1';
const ACTIVE_KEY = 'auspex.profile';

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function parseList(text: string | null): SavedProfile[] | null {
  try {
    const list: unknown = JSON.parse(text ?? 'null');
    if (!Array.isArray(list)) return null;
    const ok = list.filter(
      (p): p is SavedProfile =>
        isRecord(p) && typeof p.id === 'string' && typeof p.label === 'string' && isRecord(p.data),
    );
    return ok.length ? ok : null;
  } catch {
    return null;
  }
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const profiles = signal<SavedProfile[]>(
  parseList(read(LIST_KEY)) ?? [{ id: newId(), label: '', data: {} }],
);
const stored = read(ACTIVE_KEY);
export const activeId = signal(
  profiles.value.find((p) => p.id === stored)?.id ?? (profiles.value[0] as SavedProfile).id,
);
export const saveFailed = signal(false);
export const removed = signal<{ profile: SavedProfile; index: number } | null>(null);

interface Slice {
  signal: Signal<unknown>;
  initial: unknown;
  valid: (x: unknown) => boolean;
}
const slices = new Map<string, Slice>();
const sliceCount = signal(0);

const active = () => profiles.peek().find((p) => p.id === activeId.peek()) as SavedProfile;

function restore(key: string, slice: Slice): void {
  const value = active().data[key];
  slice.signal.value = value !== undefined && slice.valid(value) ? value : slice.initial;
}

export function persist<T>(key: string, s: Signal<T>, valid: (x: unknown) => boolean): void {
  const slice = { signal: s as Signal<unknown>, initial: s.peek(), valid };
  batch(() => {
    restore(key, slice);
    slices.set(key, slice);
    sliceCount.value = slices.size;
  });
}

export function switchProfile(id: string): void {
  batch(() => {
    activeId.value = id;
    for (const [key, slice] of slices) restore(key, slice);
  });
}

/** Add a profile and switch to it. Without `data` it starts blank but keeps the calculation rules. */
export function addProfile(data?: SavedProfile['data'], label = ''): void {
  const { rules: r, modules: m } = active().data;
  const profile = { id: newId(), label, data: structuredClone(data ?? { rules: r, modules: m }) };
  batch(() => {
    profiles.value = [...profiles.value, profile];
    switchProfile(profile.id);
  });
}

export const duplicateProfile = (label: string) => addProfile(active().data, label);

export function renameProfile(label: string): void {
  const id = activeId.value;
  profiles.value = profiles.value.map((p) => (p.id === id ? { ...p, label: label.trim() } : p));
}

export function removeProfile(): void {
  const list = profiles.value;
  if (list.length < 2) return;
  const index = list.findIndex((p) => p.id === activeId.value);
  const rest = list.filter((_, i) => i !== index);
  batch(() => {
    removed.value = { profile: list[index] as SavedProfile, index };
    profiles.value = rest;
    switchProfile((rest[Math.max(0, index - 1)] as SavedProfile).id);
  });
}

export function undoRemove(): void {
  const last = removed.value;
  if (!last) return;
  batch(() => {
    const list = [...profiles.value];
    list.splice(last.index, 0, last.profile);
    profiles.value = list;
    removed.value = null;
    switchProfile(last.profile.id);
  });
}

/** A share link opens in its own profile, so it never overwrites saved input. */
export async function openSharedLink(hash: string, label: string): Promise<boolean> {
  const token = new URLSearchParams(hash.split('?')[1] ?? '').get('s');
  const state = token ? await decodeShared(token) : null;
  if (!state) return false;
  batch(() => {
    addProfile(active().data, label);
    applyShared(state);
  });
  return true;
}

persist(
  'birth',
  birth,
  (x) => isRecord(x) && !!parseBirth({ ...x, gender: x.gender || undefined }),
);
persist('rules', rules, (x) => isRecord(x) && typeof x.solar === 'string');
persist('modules', modules, (x) => !!parseModules(x));
persist('pick', pick, (x) => x === undefined || typeof x === 'number');
persist(
  'name',
  nameInput,
  (x) => isRecord(x) && typeof x.surname === 'string' && typeof x.given === 'string',
);

// Autosave. An invalid value (half-typed input) keeps the last valid one.
effect(() => {
  void sliceCount.value;
  const values = [...slices].map(([key, s]) => [key, s.signal.value, s.valid] as const);
  const { id, data } = active();
  const next = { ...data };
  for (const [key, value, valid] of values) {
    if (value === undefined) delete next[key];
    else if (valid(value)) next[key] = value;
  }
  if (JSON.stringify(next) === JSON.stringify(data)) return;
  profiles.value = profiles.peek().map((p) => (p.id === id ? { ...p, data: next } : p));
});

effect(() => {
  saveFailed.value = !write(LIST_KEY, JSON.stringify(profiles.value));
});
effect(() => {
  write(ACTIVE_KEY, activeId.value);
});

// Another tab saved: follow it, so tabs do not overwrite each other.
window.addEventListener('storage', (e) => {
  const list = e.key === LIST_KEY ? parseList(e.newValue) : null;
  if (!list) return;
  batch(() => {
    profiles.value = list;
    switchProfile((list.find((p) => p.id === activeId.peek()) ?? (list[0] as SavedProfile)).id);
  });
});
