import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import {
  activeId,
  addProfile,
  duplicateProfile,
  profiles,
  removed,
  removeProfile,
  renameProfile,
  type SavedProfile,
  saveFailed,
  switchProfile,
  undoRemove,
} from '../profilesState';
import { lang } from '../state';
import './profiles.css';

function labelOf(p: SavedProfile, index: number): string {
  const name = p.data.name as { surname?: string; given?: string } | undefined;
  const fallback = `${t(lang.value, 'profileDefault')} ${index + 1}`;
  return p.label || `${name?.surname ?? ''}${name?.given ?? ''}` || fallback;
}

export function ProfileBar() {
  const L = lang.value;
  const [renaming, setRenaming] = useState(false);
  const list = profiles.value;
  const current = list.findIndex((p) => p.id === activeId.value);
  const currentLabel = labelOf(list[current] as SavedProfile, current);

  const commit = (input: HTMLInputElement) => {
    if (input.value !== currentLabel) renameProfile(input.value);
    setRenaming(false);
  };

  return (
    <section class="profiles" aria-label={t(L, 'profilesTitle')}>
      <div class="profile-chips">
        {list.map((p, i) =>
          renaming && i === current ? (
            <input
              key={p.id}
              ref={(el) => el?.focus()}
              aria-label={t(L, 'profileRename')}
              maxLength={40}
              defaultValue={currentLabel}
              onBlur={(e) => commit(e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit(e.currentTarget);
                if (e.key === 'Escape') {
                  e.currentTarget.value = currentLabel; // the blur on removal must not rename
                  setRenaming(false);
                }
              }}
            />
          ) : (
            <button
              key={p.id}
              type="button"
              class="chip"
              aria-pressed={i === current}
              onClick={() => switchProfile(p.id)}
            >
              {labelOf(p, i)}
            </button>
          ),
        )}
        <button type="button" onClick={() => addProfile()}>
          + {t(L, 'profileNew')}
        </button>
      </div>
      <div class="profile-actions">
        <button type="button" onClick={() => setRenaming(true)}>
          {t(L, 'profileRename')}
        </button>
        <button
          type="button"
          onClick={() => duplicateProfile(`${currentLabel} ${t(L, 'profileCopySuffix')}`)}
        >
          {t(L, 'profileDuplicate')}
        </button>
        {list.length > 1 && (
          <button type="button" onClick={removeProfile}>
            {t(L, 'profileDelete')}
          </button>
        )}
        {removed.value && (
          <button type="button" onClick={undoRemove}>
            {t(L, 'profileUndo')}: {removed.value.profile.label || t(L, 'profileDeleted')}
          </button>
        )}
        <span class="muted" role="status">
          {t(L, saveFailed.value ? 'profileSaveFailed' : 'profileSaved')}
        </span>
      </div>
    </section>
  );
}
