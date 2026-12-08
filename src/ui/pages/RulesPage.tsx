import { DEFAULT_SELECTION } from '../../engine/modules';
import { CONVENTIONS_VERSION, DEFAULT_RULES, profileId } from '../../engine/profile';
import { fmt, t } from '../../i18n';
import { modules, profile, rules } from '../chartState';
import { RulesEditor } from '../components/RulesEditor';
import { lang } from '../state';

export function RulesPage() {
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'rulesPageTitle')}</h2>
      <p>{t(L, 'rulesPageIntro')}</p>
      <RulesEditor />
      <ul>
        <li>{t(L, 'ruleReasonSolar')}</li>
        <li>{t(L, 'ruleReasonRollover')}</li>
        <li>{t(L, 'ruleReasonTerms')}</li>
      </ul>
      <p class="muted small">
        {t(L, 'profileLabel')}: <code>{profileId(profile.value)}</code> ·{' '}
        {fmt(t(L, 'conventionsVersion'), { n: CONVENTIONS_VERSION })}
      </p>
      <button
        type="button"
        onClick={() => {
          rules.value = DEFAULT_RULES;
          modules.value = DEFAULT_SELECTION;
        }}
      >
        {t(L, 'rulesReset')}
      </button>
    </section>
  );
}
