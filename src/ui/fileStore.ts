/**
 * Profiles kept in a file the user picks (File System Access API: Chromium browsers).
 * The file handle is remembered in IndexedDB; localStorage cannot hold it.
 */
type Access = { mode: 'readwrite' };
export type FileHandle = FileSystemFileHandle & {
  queryPermission(access: Access): Promise<PermissionState>;
  requestPermission(access: Access): Promise<PermissionState>;
};
type Pickers = {
  showSaveFilePicker?: (options: object) => Promise<FileHandle>;
  showOpenFilePicker?: (options: object) => Promise<[FileHandle]>;
};

const pickers = () => window as unknown as Required<Pickers>;
const types = [{ description: 'auspex profiles', accept: { 'application/json': ['.json'] } }];

export const canUseFile = (): boolean => 'showSaveFilePicker' in window;
export const pickNewFile = () =>
  pickers().showSaveFilePicker({ suggestedName: 'auspex-profiles.json', types });
export const pickFile = async () => (await pickers().showOpenFilePicker({ types }))[0];

export async function writeFile(handle: FileHandle, text: string): Promise<void> {
  const out = await handle.createWritable(); // replaces the file only on close
  await out.write(text);
  await out.close();
}

async function inStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const done = <R>(request: IDBRequest<R>) =>
    new Promise<R>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  const open = indexedDB.open('auspex', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('handles');
  const db = await done(open);
  try {
    return await done(run(db.transaction('handles', mode).objectStore('handles')));
  } finally {
    db.close(); // waits for the transaction to finish
  }
}

export const rememberFile = (handle: FileHandle) =>
  inStore('readwrite', (s) => s.put(handle, 'profiles'));
export const recallFile = () =>
  inStore<FileHandle | undefined>('readonly', (s) => s.get('profiles'));
export const forgetFile = () => inStore('readwrite', (s) => s.delete('profiles'));
