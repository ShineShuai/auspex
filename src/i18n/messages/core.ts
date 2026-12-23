// Messages for: core. Owner: shared (frozen). zh is typed against en: a missing or extra key fails the build.
const en = {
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
  soon: 'Planned for a later milestone.',
  profileLabel: 'Rules ID',
  conventionsVersion: 'conventions v{n}',
  linkConventionsOld:
    'This link was made with calculation conventions v{from}; this app uses v{to}, so the results may differ from what the sender saw.',
} as const;

const zh: Record<keyof typeof en, string> = {
  appTitle: 'auspex',
  appTagline: '八字 · 五行 · 姓名评分',
  navChart: '命盘',
  navName: '姓名',
  navCompare: '对比',
  navRules: '规则',
  navLearn: '学习',
  switchLang: 'English',
  switchTheme: '主题',
  themeAuto: '自动',
  themeLight: '浅色',
  themeDark: '深色',
  soon: '计划在后续里程碑实现。',
  profileLabel: '规则编号',
  conventionsVersion: '约定 v{n}',
  linkConventionsOld: '此链接按计算约定 v{from} 生成，本应用为 v{to}，结果可能与发送者所见不同。',
};

export const core = { en, zh };
