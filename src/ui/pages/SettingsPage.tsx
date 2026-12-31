// Things that do not change the calculation; one tab each, and the tabs are links.
import { type MessageKey, t } from '../../i18n';
import { LangButton, ThemeButton } from '../components/Preferences';
import { DataSettings } from '../components/Settings';
import { SharePanel } from '../components/SharePanel';
import { lang, SETTINGS_TABS, type SettingsTab, settingsTab } from '../state';
import { ChartExport, ChartResults } from './ChartPage';
import { LearnPage } from './LearnPage';

const TAB_KEYS = {
  data: 'tabData',
  appearance: 'tabAppearance',
  share: 'shareExport',
  about: 'tabAbout',
} as const satisfies Record<SettingsTab, MessageKey>;

function Appearance() {
  return (
    <section class="card actions">
      <LangButton />
      <ThemeButton />
    </section>
  );
}

function Share() {
  return (
    <>
      <div class="stack no-print">
        <SharePanel />
        <ChartExport />
      </div>
      {/* "Print or save as PDF" prints the chart, so the chart has to be in the page */}
      <div class="print-only">
        <ChartResults />
      </div>
    </>
  );
}

const PANELS = { data: DataSettings, appearance: Appearance, share: Share, about: LearnPage };

export function SettingsPage() {
  const L = lang.value;
  const tab = settingsTab.value;
  const Panel = PANELS[tab];
  return (
    <div class="stack settings-page">
      <nav class="no-print" aria-label={t(L, 'settingsTitle')}>
        {SETTINGS_TABS.map((x) => (
          <a key={x} href={`#/settings/${x}`} aria-current={x === tab ? 'page' : undefined}>
            {t(L, TAB_KEYS[x])}
          </a>
        ))}
      </nav>
      <div class="stack">
        <Panel />
      </div>
    </div>
  );
}
