// Messages for: spread. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  spreadTitle: 'How much do the conventions matter?',
  spreadRange:
    'Across 12 settings of the tally layers the score ranges {min}–{max} ({lo} … {hi}).',
  spreadSame: 'The weak / strong verdict is the same under every setting.',
  spreadFlips: 'The verdict flips under other settings. Single changes that move it:',
  spreadSingle: '{what}: score {score} ({band}, leans {lean})',
  spreadHiddenOn: 'hidden stems on',
  spreadHiddenOff: 'hidden stems off',
  spreadSeasonalOn: '旺相休囚死 on',
  spreadSeasonalOff: '旺相休囚死 off',
  spreadMonthK: 'month weight ×{k}',
  leanWeak: 'weak',
  leanStrong: 'strong',
  leanMixed: 'mixed (depends on the hour)',
  hourRangeText:
    'Hour unknown: across the {n} possible hours the score ranges {min}–{max}; lean: {lean}.',
} as const;

const zh: Record<keyof typeof en, string> = {
  spreadTitle: '算法约定影响有多大？',
  spreadRange: '在 12 种五行统计设置下，得分范围 {min}–{max}（{lo} … {hi}）。',
  spreadSame: '各种设置下，偏强偏弱的判断相同。',
  spreadFlips: '换一种设置，偏强偏弱会改变。单项改动如下：',
  spreadSingle: '{what}：得分 {score}（{band}，{lean}）',
  spreadHiddenOn: '含藏干',
  spreadHiddenOff: '不含藏干',
  spreadSeasonalOn: '用旺相休囚死',
  spreadSeasonalOff: '不用旺相休囚死',
  spreadMonthK: '月令权重 ×{k}',
  leanWeak: '偏弱',
  leanStrong: '偏强',
  leanMixed: '不定（取决于时辰）',
  hourRangeText: '时辰未知：{n} 个可能的时辰下得分 {min}–{max}；判断：{lean}。',
};

export const spread = { en, zh };
