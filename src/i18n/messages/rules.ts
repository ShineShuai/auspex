// Messages for: rules. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  rulesTitle: 'Rules',
  ruleSolar: 'Clock for day and hour',
  solarTrue: 'True solar time',
  solarMean: 'Mean solar time',
  solarCivil: 'Civil clock (standard time)',
  ruleRollover: 'Day changes at',
  roll23: '23:00 (late 子 belongs to the next day)',
  roll00: '00:00 (midnight)',
  rulesPageTitle: 'Conventions',
  rulesPageIntro: 'Every convention is explicit. Current values and reasons:',
  rulesReset: 'Reset to defaults',
  ruleReasonSolar:
    'The hour pillar is defined by the Sun, so true solar time is the default (up to about 2 h off clock time in far-west China).',
  ruleReasonRollover:
    'One boundary for day and hour. Late 子 takes the next day’s hour stem under both rules.',
  ruleReasonTerms:
    'Year and month change at the exact solar-term instant (立春 and the 12 节), independent of the clock.',
} as const;

const zh: Record<keyof typeof en, string> = {
  rulesTitle: '规则',
  ruleSolar: '日柱与时柱所用钟表',
  solarTrue: '真太阳时',
  solarMean: '平太阳时',
  solarCivil: '民用时（标准时间）',
  ruleRollover: '换日时刻',
  roll23: '23:00（晚子时算次日）',
  roll00: '00:00（零点）',
  rulesPageTitle: '约定',
  rulesPageIntro: '每项约定都是显式的。当前取值与理由：',
  rulesReset: '恢复默认',
  ruleReasonSolar:
    '时柱由太阳位置定义，因此默认采用真太阳时（中国西部与北京时间可相差约 2 小时）。',
  ruleReasonRollover: '日与时共用同一个边界；两种规则下晚子时的时干都取次日。',
  ruleReasonTerms: '年柱与月柱按节令的精确时刻（立春与十二节）切换，与钟表无关。',
};

export const rules = { en, zh };
