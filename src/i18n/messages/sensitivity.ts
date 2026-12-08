// Messages for: sensitivity. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  sensTitle: 'How stable is this chart?',
  badgeStable: 'Stable',
  badgeNear: 'Near a boundary',
  badgeConvention: 'Depends on the rules',
  badgePredicted: 'Predicted solar terms',
  sensTimeTitle: 'Time boundaries (±{n} min)',
  sensNone: 'No pillar changes within ±{n} min.',
  sensNearest: 'Nearest change: {m} min {dir}.',
  dirBefore: 'before',
  dirAfter: 'after',
  sensRulesTitle: 'Rule matrix (day and hour pillars)',
  sensRulesNote: 'Year and month follow absolute instants, so they do not depend on these rules.',
  sensPredictedNote:
    'After 2026, solar-term times rest on a predicted delta-T and can be off by minutes.',
  sensHourUnknownNote: 'Stability checks need a known hour.',
} as const;

const zh: Record<keyof typeof en, string> = {
  sensTitle: '这张命盘有多稳定？',
  badgeStable: '稳定',
  badgeNear: '临近交界',
  badgeConvention: '随规则变化',
  badgePredicted: '节令为预测值',
  sensTimeTitle: '时间交界（±{n} 分钟）',
  sensNone: '±{n} 分钟内四柱不变。',
  sensNearest: '最近的变化：{dir} {m} 分钟。',
  dirBefore: '之前',
  dirAfter: '之后',
  sensRulesTitle: '规则矩阵（日柱与时柱）',
  sensRulesNote: '年柱与月柱按绝对时刻判定，不受这些规则影响。',
  sensPredictedNote: '2026 年之后的节令时刻基于预测的 ΔT，可能相差数分钟。',
  sensHourUnknownNote: '稳定性检查需要已知时辰。',
};

export const sensitivity = { en, zh };
