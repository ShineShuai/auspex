/**
 * Saved profiles: named snapshots of everything the user typed, autosaved in this browser.
 * A feature opts in with `persist(key, signal, codec)`; lazy chunks may register late.
 * With a passphrase the list is stored encrypted and stays locked until it is typed.
 * The list lives in exactly one place: this browser's storage, or a file the user picked.
 */
import { batch, effect, type Signal, signal } from '@preact/signals';
import { canonicalJson } from '../engine/hash';
import { DEFAULT_NAME_SELECTION } from '../engine/nameSelection';
import {
  decodeShared,
  isRecord,
  parseBirth,
  parseModules,
  parseNameSelection,
  parseRules,
} from '../engine/share';
import { birth, modules, pick, rules } from './chartState';
import { type Codec, when } from './codec';
import { isPick } from './draftBirth';
import {
  type FileHandle,
  forgetFile,
  pickFile,
  pickNewFile,
  recallFile,
  rememberFile,
  writeFile,
} from './fileStore';
import { discardPrevious, keepPrevious, previousCopy } from './previousCopy';
import { nameOf, parseList, readable, type SavedProfile } from './profileList';
import { applyShared, nameInput, nameSelection } from './share';
import { read, today, write } from './storage';
import { createKey, decrypt, isSealed, seal, unseal, unsealFirst, type VaultKey } from './vault';

export type { SavedProfile };

const LIST_KEY = 'auspex.profiles.v1';
const ACTIVE_KEY = 'auspex.profile';
const MODE_KEY = 'auspex.store'; // 'file' when the list lives in a file
const DAMAGED_KEY = 'auspex.profiles.damaged'; // copy of an unreadable list
const REV_KEY = 'auspex.rev'; // tells other tabs that the file changed
const EXPORT_KEY = 'auspex.backup.day';

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const raw = read(LIST_KEY);
// The first save drops what cannot be read: keep the original for the user to repair.
if (raw !== null && !isSealed(raw) && !parseList(raw, true)) write(DAMAGED_KEY, raw);
/** The kept original, until the user deletes it. */
export const damaged = signal(read(DAMAGED_KEY));
export function discardDamaged(): void {
  localStorage.removeItem(DAMAGED_KEY);
  damaged.value = null;
}
/** Adds what the kept copy holds and the list lacks; returns how many. */
export function recoverDamaged(cutMark: string): number {
  const have = new Set(profiles.peek().map((p) => p.id));
  return append(readable(damaged.peek() ?? '', cutMark).filter((p) => !have.has(p.id)));
}

function append(found: SavedProfile[]): number {
  const [first] = found;
  if (first) {
    batch(() => {
      profiles.value = [...profiles.peek(), ...found];
      switchProfile(first.id);
    });
  }
  return found.length;
}

/** Every saved value of `old` is still in `now` (which may have gained more since). */
const holds = (now: SavedProfile, old: SavedProfile): boolean =>
  Object.entries(old.data).every(([k, v]) => canonicalJson(now.data[k]) === canonicalJson(v));

/** Adds what the earlier copy holds and the list lost or changed since; overwrites nothing. */
export async function restorePrevious(mark: string): Promise<number> {
  const copy = previousCopy() ?? '';
  const text = isSealed(copy) ? vaultKey && (await decrypt(vaultKey, copy)) : copy;
  const current = profiles.peek();
  const found = (parseList(text) ?? [])
    .filter((old) => !current.some((now) => holds(now, old)))
    .map((old) =>
      current.some((now) => now.id === old.id)
        ? { ...old, id: newId(), label: `${nameOf(old)} ${mark}`.trim() }
        : old,
    );
  return append(found);
}
const earlier = previousCopy();
/** The list vanished from storage while its earlier copy is still there. */
export const lost = raw === null && earlier !== null && !isSealed(earlier);
// A list damaged past recognition still needs the passphrase, for the earlier copy.
const sealed = isSealed(raw) || (!parseList(raw, true) && isSealed(earlier));
export const encrypted = signal(sealed);
/** Switching stores reloads the page, so this is fixed for the page's life. */
export const inFile = read(MODE_KEY) === 'file';
/** The list is not readable yet (passphrase or file access): nothing is shown or written. */
export const locked = signal(inFile || sealed);
export const needsAccess = signal(inFile);
export const fileName = signal('');
/** The file cannot be read in full: it is shown as such and never written. */
export const fileDamaged = signal(false);
let file: FileHandle | null = null;
let seen = 0; // the file's modification time when last read or written
let vaultKey: VaultKey | null = null;

const blank = (): SavedProfile => ({ id: newId(), label: '', data: {} });
export const profiles = signal<SavedProfile[]>(
  (locked.peek() ? null : parseList(raw)) ?? [blank()],
);
const pickId = (list: SavedProfile[], id: string | null) =>
  list.find((p) => p.id === id)?.id ?? (list[0] as SavedProfile).id;
export const activeId = signal(pickId(profiles.value, read(ACTIVE_KEY)));
export const saveFailed = signal(false);
export const removed = signal<{ profile: SavedProfile; index: number } | null>(null);

interface Slice {
  signal: Signal<unknown>;
  initial: unknown;
  parse: Codec<unknown>;
}
const slices = new Map<string, Slice>();
const sliceCount = signal(0);

const active = () => profiles.peek().find((p) => p.id === activeId.peek()) as SavedProfile;

function restore(key: string, slice: Slice): void {
  const stored = active().data[key];
  const value = stored === undefined ? undefined : slice.parse(stored);
  slice.signal.value = value === undefined ? slice.initial : value;
}

export function persist<T>(key: string, s: Signal<T>, parse: Codec<T>): void {
  const slice = { signal: s as Signal<unknown>, initial: s.peek(), parse };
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

export function duplicateProfile(label: string, id = activeId.peek()): void {
  addProfile(profiles.peek().find((p) => p.id === id)?.data, label);
}

export function renameProfile(label: string, id = activeId.peek()): void {
  profiles.value = profiles.value.map((p) => (p.id === id ? { ...p, label: label.trim() } : p));
}

export function removeProfile(id = activeId.peek()): void {
  const list = profiles.value;
  if (list.length < 2) return;
  const index = list.findIndex((p) => p.id === id);
  const rest = list.filter((p) => p.id !== id);
  batch(() => {
    removed.value = { profile: list[index] as SavedProfile, index };
    profiles.value = rest;
    if (id === activeId.peek()) switchProfile((rest[Math.max(0, index - 1)] as SavedProfile).id);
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
  const state = token && !locked.peek() ? await decodeShared(token) : null;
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
  when((x) => isRecord(x) && !!parseBirth({ ...x, gender: x.gender || undefined })),
);
persist('rules', rules, (x) => parseRules(x) ?? undefined);
persist('modules', modules, (x) => parseModules(x) ?? undefined);
persist('pick', pick, when(isPick));
// Eager, like the name: a link applies it before the name page loads. Missing keys get their default.
persist('nameSelection', nameSelection, (x) =>
  isRecord(x) ? (parseNameSelection({ ...DEFAULT_NAME_SELECTION, ...x }) ?? undefined) : undefined,
);
persist(
  'name',
  nameInput,
  when((x) => isRecord(x) && typeof x.surname === 'string' && typeof x.given === 'string'),
);

// Autosave. An invalid value (half-typed input) keeps the last valid one.
effect(() => {
  if (locked.value) return;
  void sliceCount.value;
  const values = [...slices].map(([key, s]) => [key, s.signal.value, s.parse] as const);
  const { id, data } = active();
  const next = { ...data };
  for (const [key, value, parse] of values) {
    if (value === undefined) delete next[key];
    else if (parse(value) !== undefined) next[key] = value;
  }
  if (JSON.stringify(next) === JSON.stringify(data)) return;
  profiles.value = profiles.peek().map((p) => (p.id === id ? { ...p, data: next } : p));
});

/** What storage holds, decrypted: skipping equal writes stops two tabs from echoing each other. */
let lastPlain = '';
let queue = Promise.resolve();

function writeList(out: string): boolean {
  keepPrevious(LIST_KEY, isSealed(out));
  return write(LIST_KEY, out);
}

function save(text: string): Promise<void> {
  lastPlain = text;
  const key = vaultKey;
  if (!key && !inFile) {
    saveFailed.value = !writeList(text);
    return queue;
  }
  queue = queue.then(async () => {
    if (text !== lastPlain) return; // a newer save is queued
    const out = key ? await seal(key, text) : text;
    saveFailed.value = !(inFile ? await saveToFile(out) : writeList(out));
  });
  return queue;
}

async function fileText(): Promise<string> {
  const current = await (file as FileHandle).getFile();
  seen = current.lastModified;
  return current.text();
}

async function saveToFile(out: string): Promise<boolean> {
  try {
    const handle = file as FileHandle;
    // Changed by someone else (another device, say): take theirs rather than overwrite it.
    if ((await handle.getFile()).lastModified !== seen) {
      await follow(await fileText());
      return !fileDamaged.peek();
    }
    if (fileDamaged.peek()) return false; // or a second edit would write over it
    await writeFile(handle, out);
    seen = (await handle.getFile()).lastModified;
    write(REV_KEY, `${seen}-${newId()}`);
    return true;
  } catch {
    return false;
  }
}

effect(() => {
  const text = JSON.stringify(profiles.value);
  if (!locked.value && text !== lastPlain) void save(text);
});
effect(() => {
  if (!locked.value) write(ACTIVE_KEY, activeId.value);
});

function load(list: SavedProfile[], id: string | null): void {
  batch(() => {
    profiles.value = list;
    locked.value = false;
    switchProfile(pickId(list, id));
  });
}

export async function unlock(passphrase: string): Promise<boolean> {
  const stored = inFile ? await fileText() : (read(LIST_KEY) ?? '');
  const copy = inFile ? '' : (previousCopy() ?? '');
  const opened = await unsealFirst([stored, copy], passphrase);
  // The list does not open but the earlier copy does: the list is damaged. Keep it, use the copy.
  if (opened?.index === 1 && write(DAMAGED_KEY, stored) && write(LIST_KEY, copy)) {
    damaged.value = stored;
  }
  const list = opened && parseList(opened.text);
  if (!opened || !list) return false;
  vaultKey = opened.key;
  lastPlain = opened.text;
  load(list, read(ACTIVE_KEY));
  return true;
}

/** Turn encryption on (or change the passphrase); null turns it off. */
export async function setPassphrase(passphrase: string | null): Promise<void> {
  const next = passphrase ? await createKey(passphrase) : null;
  await queue;
  vaultKey = next;
  encrypted.value = next !== null;
  if (next) discardDamaged(); // no plain copy beside an encrypted list
  await save(JSON.stringify(profiles.peek()));
  discardPrevious(); // made under the old setting: plain beside encrypted, or an old passphrase
}

export function eraseAll(): void {
  localStorage.removeItem(LIST_KEY);
  discardDamaged();
  discardPrevious();
  location.reload();
}

/** Read the remembered file. `ask` shows the permission prompt and needs a click. */
export async function openFile(ask = false): Promise<void> {
  try {
    const handle = await recallFile();
    if (!handle) return;
    fileName.value = handle.name;
    const access = { mode: 'readwrite' } as const;
    const state = await (ask ? handle.requestPermission(access) : handle.queryPermission(access));
    if (state !== 'granted') return;
    file = handle;
    const text = await fileText();
    const list = parseList(text, true);
    fileDamaged.value = !list && !isSealed(text);
    if (fileDamaged.peek()) return; // stay locked and leave the file alone
    batch(() => {
      encrypted.value = isSealed(text);
      needsAccess.value = false;
      if (list) {
        lastPlain = text;
        load(list, read(ACTIVE_KEY));
      }
    });
  } catch {
    // Moved or deleted file: the access screen offers to stop using it.
  }
}

/** What a repair would write: the profiles open here, then what only the damaged file holds. */
export async function readRepair(cutMark: string) {
  const original = await fileText();
  const open = locked.peek() ? [] : profiles.peek();
  const have = new Set(open.map((p) => p.id));
  const list = [...open, ...readable(original, cutMark).filter((p) => !have.has(p.id))];
  return { original, list };
}

/** Writes `list` over the file. A file that changed since `readRepair` is followed instead. */
export function applyRepair(list: SavedProfile[]): void {
  lastPlain = ''; // write even if the list on screen stays the same
  batch(() => {
    fileDamaged.value = false;
    needsAccess.value = false;
    load(list, read(ACTIVE_KEY));
  });
}

async function useFile(handle: FileHandle): Promise<void> {
  await rememberFile(handle);
  if (!write(MODE_KEY, 'file')) return;
  localStorage.removeItem(LIST_KEY);
  discardDamaged(); // the list lives in the file and nowhere else
  discardPrevious();
  location.reload();
}

/** Move the profiles into a new file. */
export async function moveToFile(): Promise<void> {
  const handle = await pickNewFile(); // first: the picker needs the click
  await queue;
  await writeFile(handle, await exportProfiles());
  await useFile(handle);
}

/** Switch to an existing profile file; false if it is not one. */
export async function openExisting(): Promise<boolean> {
  const handle = await pickFile();
  const text = await (await handle.getFile()).text();
  if (!isSealed(text) && !parseList(text, true)) return false;
  await useFile(handle);
  return true;
}

/** Back to browser storage. The file is left as it is. */
export async function stopUsingFile(): Promise<void> {
  if (!locked.peek()) {
    await queue;
    if (!write(LIST_KEY, await exportProfiles())) {
      saveFailed.value = true;
      return;
    }
  }
  await forgetFile();
  localStorage.removeItem(MODE_KEY);
  location.reload();
}

/** The backup file's text: encrypted exactly when the stored profiles are. */
export async function exportProfiles(): Promise<string> {
  const text = JSON.stringify(profiles.peek());
  return vaultKey ? seal(vaultKey, text) : text;
}

/** The day of the last export to a file from this browser. */
export const exportDay = signal(read(EXPORT_KEY));
export function noteExport(): void {
  const day = today();
  if (write(EXPORT_KEY, day)) exportDay.value = day;
}

/** Adds the file's profiles beside the existing ones, also from a damaged file; returns how many. */
export async function importProfiles(
  file: string,
  passphrase = '',
  cutMark = '',
): Promise<number> {
  const text = isSealed(file) ? (await unseal(file, passphrase))?.text : file;
  const list = readable(text ?? '', cutMark);
  profiles.value = [...profiles.value, ...list.map((p) => ({ ...p, id: newId() }))];
  return list.length;
}

/** Adopt what another tab or device stored. */
async function follow(stored: string | null): Promise<void> {
  // Erased, or encryption turned on or off elsewhere: start over from storage.
  if (stored === null || isSealed(stored) !== encrypted.peek()) return location.reload();
  if (locked.peek()) return;
  const text = vaultKey ? await decrypt(vaultKey, stored) : stored;
  if (text === null) return location.reload(); // the passphrase was changed
  const list = parseList(text, true);
  if (inFile) fileDamaged.value = !list;
  if (!list) return;
  lastPlain = text;
  // Reload the inputs only if the open profile changed: half-typed input must survive.
  const mine = list.find((p) => p.id === activeId.peek());
  if (mine && JSON.stringify(mine.data) === JSON.stringify(active().data)) profiles.value = list;
  else load(list, activeId.peek());
}

// Another tab saved: follow it, so tabs do not overwrite each other.
window.addEventListener('storage', async (e) => {
  if (e.key === MODE_KEY) location.reload();
  else if (!inFile && e.key === LIST_KEY) await follow(e.newValue);
  else if (e.key === REV_KEY && file) await follow(await fileText());
});

if (inFile) void openFile();
