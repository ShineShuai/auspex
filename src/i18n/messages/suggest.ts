// Messages for: suggest. Owner: Dev B. zh is typed against en: a missing or extra key fails the build.
const en = {
  suggestTitle: 'Suggest names',
  suggestLength: 'Characters in the given name',
  suggestOne: '1',
  suggestTwo: '2',
  suggestCount: 'How many',
  suggestWider: 'Include less common characters (GB 2312 level 2)',
  suggestAnyChar: 'Also characters that names rarely use',
  suggestRun: 'Suggest',
  suggestRunning: 'Searching…',
  suggestNeedChart: 'Suggestions need a chart. Enter a birth on the Chart page.',
  suggestNeedSurname: 'Enter a valid surname first.',
  suggestResult: '{n} names from a pool of {pool} characters ({evaluated} scored in {ms} ms).',
  suggestUse: 'Use',
  suggestNone: 'No name could be scored.',
  suggestError: 'The search failed: {message}',
} as const;

const zh: Record<keyof typeof en, string> = {
  suggestTitle: '推荐名字',
  suggestLength: '名的字数',
  suggestOne: '1',
  suggestTwo: '2',
  suggestCount: '数量',
  suggestWider: '包含较生僻的字（GB 2312 二级）',
  suggestAnyChar: '包括人名少用的字',
  suggestRun: '推荐',
  suggestRunning: '搜索中…',
  suggestNeedChart: '推荐需要命盘。请先在“命盘”页输入出生信息。',
  suggestNeedSurname: '请先输入有效的姓。',
  suggestResult: '从 {pool} 个字中选出 {n} 个名字（共评分 {evaluated} 个，用时 {ms} 毫秒）。',
  suggestUse: '使用',
  suggestNone: '没有可评分的名字。',
  suggestError: '搜索失败：{message}',
};

export const suggest = { en, zh };
