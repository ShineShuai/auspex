import { CONVENTIONS_VERSION, DEFAULT_RULES, profileId } from '../../engine/profile';
import { fmt, t } from '../../i18n';
import { rules } from '../chartState';
import { lang } from '../state';
import { RulesEditor } from './RulesEditor';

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
        {t(L, 'profileLabel')}: <code>{profileId(rules.value)}</code> ·{' '}
        {fmt(t(L, 'conventionsVersion'), { n: CONVENTIONS_VERSION })}
      </p>
      <button type="button" onClick={() => (rules.value = DEFAULT_RULES)}>
        {t(L, 'rulesReset')}
      </button>
    </section>
  );
}
