/** The settings dialog (profiles, backup, passphrase) and the unlock screen. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { fmt, type MessageKey, t } from '../../i18n';
import { download } from '../download';
import { canUseFile } from '../fileStore';
import { nameOf, parseList } from '../profileList';
import * as store from '../profilesState';
import { lang } from '../state';
import { askToKeep } from '../storage';
import { isSealed } from '../vault';
import { FileDamaged } from './DamagedNotice';
import { PreviousCopy } from './PreviousCopy';
import './settings.css';

const tr = (key: MessageKey) => t(lang.value, key);
const MIN_LENGTH = 8;

/** Something worth keeping was made: the file, if one is used, needs no such request. */
const keep = () => {
  if (!store.inFile) askToKeep();
};

/** The chosen label or the name; equal ones are numbered so they can be told apart. */
function labelOf(p: store.SavedProfile, index: number): string {
  const name = nameOf(p);
  if (!name) return `${tr('profileDefault')} ${index + 1}`;
  const earlier = store.profiles.value.slice(0, index).filter((x) => nameOf(x) === name).length;
  return earlier ? `${name} (${earlier + 1})` : name;
}

export function SettingsButton() {
  const [open, setOpen] = useState(false);
  const list = store.profiles.value;
  const index = list.findIndex((p) => p.id === store.activeId.value);
  if (store.locked.value) return null;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        ⚙ {tr('settingsTitle')}: {labelOf(list[index] as store.SavedProfile, index)}
      </button>
      {open && <Dialog onClose={() => setOpen(false)} />}
    </>
  );
}

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} class="settings" onClose={onClose} aria-labelledby="settings-title">
      <div class="settings-head">
        <h2 id="settings-title">{tr('settingsTitle')}</h2>
        <button type="button" onClick={close}>
          {tr('settingsClose')}
        </button>
      </div>
      <Profiles onPick={close} />
      <Storage />
      <Backup />
      <Passphrase />
      {store.saveFailed.value && <p role="alert">{tr('profileSaveFailed')}</p>}
    </dialog>
  );
}

function Profiles({ onPick }: { onPick: () => void }) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const list = store.profiles.value;
  const rename = (id: string) => {
    store.renameProfile(draft, id);
    setRenaming(null);
  };
  return (
    <section>
      <h3>{tr('profilesTitle')}</h3>
      <p class="muted">{tr('profileSaved')}</p>
      <ul>
        {list.map((p, i) => {
          const label = labelOf(p, i);
          const date = (p.data.birth as { date?: string } | undefined)?.date;
          return (
            <li key={p.id}>
              {renaming === p.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename(p.id);
                  }}
                >
                  <input
                    ref={(el) => el?.focus()}
                    aria-label={tr('profileRename')}
                    maxLength={40}
                    value={draft}
                    onInput={(e) => setDraft(e.currentTarget.value)}
                  />
                  <button type="submit">{tr('settingsSave')}</button>
                </form>
              ) : (
                <button
                  type="button"
                  class="pick"
                  aria-current={p.id === store.activeId.value}
                  onClick={() => {
                    store.switchProfile(p.id);
                    onPick();
                  }}
                >
                  <strong>{label}</strong>
                  <span class="muted">{date}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDraft(label);
                  setRenaming(p.id);
                }}
              >
                {tr('profileRename')}
              </button>
              <button
                type="button"
                onClick={() => {
                  store.duplicateProfile(`${label} ${tr('profileCopySuffix')}`, p.id);
                  keep();
                }}
              >
                {tr('profileDuplicate')}
              </button>
              <button
                type="button"
                disabled={list.length < 2}
                onClick={() => store.removeProfile(p.id)}
              >
                {tr('profileDelete')}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => {
          store.addProfile();
          keep();
        }}
      >
        + {tr('profileNew')}
      </button>
      {store.removed.value && (
        <button type="button" onClick={store.undoRemove}>
          {tr('profileUndo')}
        </button>
      )}
    </section>
  );
}

function Storage() {
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState<MessageKey | null>(null);
  // Closing a file picker rejects with AbortError: not a failure.
  const attempt = (action: () => Promise<unknown>) => async () => {
    setStatus(null);
    try {
      if ((await action()) === false) setStatus('backupFailed');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus('profileSaveFailed');
    }
  };
  return (
    <section>
      <h3>{tr('storeTitle')}</h3>
      {store.inFile ? (
        <>
          <p class="muted">
            {tr('storeInFile')} <code>{store.fileName.value}</code>
          </p>
          <button type="button" onClick={attempt(store.stopUsingFile)}>
            {tr('storeStop')}
          </button>
        </>
      ) : (
        <>
          <p class="muted">{tr(canUseFile() ? 'storeInBrowser' : 'storeNoFiles')}</p>
          {canUseFile() && (
            <>
              <button type="button" onClick={attempt(store.moveToFile)}>
                {tr('storeNew')}
              </button>
              <button
                type="button"
                onClick={confirming ? attempt(store.openExisting) : () => setConfirming(true)}
              >
                {tr(confirming ? 'storeOpenConfirm' : 'storeOpen')}
              </button>
            </>
          )}
        </>
      )}
      {status && <p role="alert">{tr(status)}</p>}
    </section>
  );
}

function Backup() {
  const [sealed, setSealed] = useState('');
  const [status, setStatus] = useState('');
  const load = async (text: string, passphrase?: string) => {
    const count = await store.importProfiles(text, passphrase, tr('recoveredCut'));
    const damaged = !isSealed(text) && !parseList(text, true);
    const done = tr(damaged ? 'backupRecovered' : 'backupImported');
    setStatus(count ? `${done} ${count}` : tr('backupFailed'));
    if (count) {
      setSealed('');
      keep();
    }
  };
  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ''; // picking the same file again must fire
    if (!file) return;
    const text = file.size < 1_000_000 ? await file.text() : '';
    setStatus('');
    if (isSealed(text)) setSealed(text);
    else await load(text);
  };
  return (
    <section>
      <h3>{tr('backupTitle')}</h3>
      {!store.inFile && (
        <p class="note">
          {tr('previousNote')} <PreviousCopy />
        </p>
      )}
      <button
        type="button"
        onClick={async () => {
          download('auspex-profiles.json', await store.exportProfiles());
          store.noteExport();
        }}
      >
        {tr('backupExport')}
      </button>
      <label class="file">
        {tr('backupImport')}
        <input type="file" accept=".json" onChange={(e) => pick(e.currentTarget)} />
      </label>
      <p class="muted">
        {store.exportDay.value
          ? fmt(tr('backupLast'), { day: store.exportDay.value })
          : tr('backupNever')}
      </p>
      {sealed && <PassForm action="backupOpen" onSubmit={(pass) => load(sealed, pass)} />}
      <p role="status">{status}</p>
    </section>
  );
}

/** One passphrase field, or two that must match when choosing a new one. */
function PassForm(props: {
  action: MessageKey;
  isNew?: boolean;
  onSubmit: (passphrase: string) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (form: HTMLFormElement) => {
    const [first, second] = [...form.querySelectorAll('input')].map((i) => i.value) as [
      string,
      string?,
    ];
    if (props.isNew && first !== second) return setError(tr('passMismatch'));
    setError('');
    setBusy(true);
    try {
      await props.onSubmit(first);
      form.reset();
    } catch {
      setError(tr(props.isNew ? 'profileSaveFailed' : 'backupFailed'));
    } finally {
      setBusy(false);
    }
  };
  const field = (key: MessageKey) => (
    <input
      type="password"
      required
      minLength={props.isNew ? MIN_LENGTH : 1}
      autocomplete={props.isNew ? 'new-password' : 'current-password'}
      placeholder={tr(key)}
      aria-label={tr(key)}
    />
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      {field('passEnter')}
      {props.isNew && field('passRepeat')}
      <button type="submit" disabled={busy}>
        {tr(props.action)}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Passphrase() {
  const on = store.encrypted.value;
  return (
    <section>
      <h3>{tr('passTitle')}</h3>
      <p class="muted">{tr(on ? 'passOnHint' : 'passOffHint')}</p>
      {crypto.subtle ? (
        <PassForm action={on ? 'passChange' : 'passSet'} isNew onSubmit={store.setPassphrase} />
      ) : (
        <p>{tr('passUnavailable')}</p>
      )}
      {on && (
        <>
          <button type="button" onClick={() => location.reload()}>
            {tr('passLock')}
          </button>
          <button type="button" onClick={() => store.setPassphrase(null)}>
            {tr('passOff')}
          </button>
        </>
      )}
    </section>
  );
}

export function Unlock() {
  const [wrong, setWrong] = useState(false);
  const [confirming, setConfirming] = useState(false);
  if (store.needsAccess.value) {
    return (
      <section class="unlock">
        <h2>{tr('storeLockedTitle')}</h2>
        <code>{store.fileName.value}</code>
        {store.fileDamaged.value && <FileDamaged />}
        <button type="button" onClick={() => store.openFile(true)}>
          {tr('storeAllow')}
        </button>
        <button type="button" onClick={store.stopUsingFile}>
          {tr('storeStop')}
        </button>
      </section>
    );
  }
  return (
    <section class="unlock">
      <h2>{tr('passLockedTitle')}</h2>
      <PassForm action="passUnlock" onSubmit={async (p) => setWrong(!(await store.unlock(p)))} />
      {wrong && <p role="alert">{tr('passWrong')}</p>}
      {store.inFile ? (
        <button type="button" onClick={store.stopUsingFile}>
          {tr('storeStop')}
        </button>
      ) : (
        <button type="button" onClick={confirming ? store.eraseAll : () => setConfirming(true)}>
          {tr(confirming ? 'passEraseConfirm' : 'passForgot')}
        </button>
      )}
    </section>
  );
}
