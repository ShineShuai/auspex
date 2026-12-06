export const en = {
  appTitle: 'auspex',
  appTagline: 'BaZi · Five elements · Name scoring',
  navChart: 'Chart',
  navName: 'Name',
  navCompare: 'Compare',
  navRules: 'Rules',
  navLearn: 'Learn',
  switchLang: '中文',
  switchTheme: 'Theme',
  themeAuto: 'Auto',
  themeLight: 'Light',
  themeDark: 'Dark',
  devTitle: 'Engine smoke test',
  devDate: 'Civil date',
  devDayPillar: 'Day pillar (civil date only; rollover and solar-time rules arrive in M1)',
  soon: 'Planned for a later milestone.',
} as const;

export type MessageKey = keyof typeof en;
