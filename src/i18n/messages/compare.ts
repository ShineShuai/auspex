// Messages for: compare view. Owner: Dev A. Add keys here only; zh is typed against en
// (a missing or extra key fails the build) and keys must be unique across all message files.
const en = {
  compareTitle: 'Compare two sets of time rules',
  compareIntro:
    'The same birth under two conventions. The year and month pillars follow absolute instants, so only the day and hour pillars can differ.',
  compareNeedsBirth: 'Enter a valid birth on the Chart page first.',
  compareProfileA: 'Current rules',
  compareProfileB: 'Alternative rules',
  compareSame: 'Both sets of rules give the same four pillars.',
  compareDiffers: 'The pillars differ: {list}.',
  compareRowPillars: 'Pillar',
  compareRowStrength: 'Day-master strength',
  compareRowUseful: 'Useful elements (扶抑)',
  compareRowLuck: 'Luck cycles',
  compareLuckLine: '{dir}, starts at {age}, first pillar {pillar}',
  compareLuckNone: 'needs a gender or a direction',
  compareAge: '{y}y {m}m {d}d',
  compareUnknownHour: 'hour unknown',
} as const;

const zh: Record<keyof typeof en, string> = {
  compareTitle: '对比两套时间规则',
  compareIntro:
    '同一个生辰在两种约定下的结果。年柱与月柱按绝对时刻判定，所以只有日柱和时柱可能不同。',
  compareNeedsBirth: '请先在“命盘”页输入有效的生辰。',
  compareProfileA: '当前规则',
  compareProfileB: '对照规则',
  compareSame: '两套规则得到相同的四柱。',
  compareDiffers: '四柱不同：{list}。',
  compareRowPillars: '柱',
  compareRowStrength: '日主强弱',
  compareRowUseful: '喜用五行（扶抑）',
  compareRowLuck: '大运',
  compareLuckLine: '{dir}，{age}起运，首柱 {pillar}',
  compareLuckNone: '需要性别或方向',
  compareAge: '{y}岁{m}月{d}天',
  compareUnknownHour: '时辰未知',
};

export const compare = { en, zh };
