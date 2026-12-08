// Messages for: relations. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  modRelations: 'Relations (合冲刑害)',
  paramRelationsHalf: 'Include half combinations (半合)',
  paramRelationsAdjacentOnly: 'Neighbouring pillars only',
  relTitle: 'Relations (合冲刑害)',
  relNone: 'No relations among these pillars.',
  relNote:
    'Combinations are listed with their would-be element but never transformed (合化 is not applied).',
  relAdjacent: 'adjacent',
  relDistant: 'distant',
} as const;

const zh: Record<keyof typeof en, string> = {
  modRelations: '合冲刑害',
  paramRelationsHalf: '包含半合',
  paramRelationsAdjacentOnly: '仅相邻柱',
  relTitle: '合冲刑害',
  relNone: '这些柱之间没有合冲刑害。',
  relNote: '合只列出其可能化成的五行，不作化合处理。',
  relAdjacent: '相邻',
  relDistant: '不相邻',
};

export const relations = { en, zh };
