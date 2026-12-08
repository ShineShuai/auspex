import { useSignalEffect } from '@preact/signals';
import { useState } from 'preact/hooks';
import { CONVENTIONS_VERSION, profileId } from '../../engine/profile';
import { encodeShared } from '../../engine/share';
import { fmt, t } from '../../i18n';
import { profile, type ShareMode, shareMode } from '../chartState';
import { collectShared } from '../shareHooks';
import { lang } from '../state';

export function SharePanel() {
  const L = lang.value;
  const mode = shareMode.value;
  const [link, setLink] = useState('');
  const [status, setStatus] = useState<'idle' | 'copied' | 'fail'>('idle');

  // Re-encodes whenever a signal read by any share hook changes.
  useSignalEffect(() => {
    let live = true;
    const state = collectShared({ includeBirth: shareMode.value === 'birth' });
    if (state) {
      encodeShared(state).then((token) => {
        if (live) setLink(`${location.href.split('#')[0]}#/chart?s=${token}`);
      });
    }
    return () => {
      live = false;
    };
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
    } catch {
      setStatus('fail');
    }
  };
  const radio = (value: ShareMode, key: 'shareRules' | 'shareBirth') => (
    <label class="inline">
      <input
        type="radio"
        name="share-mode"
        checked={mode === value}
        onChange={() => {
          shareMode.value = value;
          setStatus('idle');
        }}
      />
      {t(L, key)}
    </label>
  );
  return (
    <section class="card">
      <h2>{t(L, 'shareTitle')}</h2>
      <div class="fields">
        {radio('rules', 'shareRules')}
        {radio('birth', 'shareBirth')}
      </div>
      <p class="muted small">{t(L, 'shareNote')}</p>
      <input class="link" readOnly value={link} aria-label={t(L, 'shareTitle')} />
      <div class="actions">
        <button type="button" onClick={copy} disabled={!link}>
          {t(L, 'shareCopy')}
        </button>
        {status === 'copied' && <span class="muted small">{t(L, 'shareCopied')}</span>}
        {status === 'fail' && <span class="muted small">{t(L, 'shareFail')}</span>}
      </div>
      <p class="muted small">
        {t(L, 'profileLabel')}: <code>{profileId(profile.value)}</code> ·{' '}
        {fmt(t(L, 'conventionsVersion'), { n: CONVENTIONS_VERSION })}
      </p>
    </section>
  );
}
