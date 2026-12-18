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
  suggestGender: 'Names for',
  suggestGenderAuto: 'Follow the chart ({now})',
  suggestGenderAny: 'Any',
  suggestGenderBoy: 'Boy',
  suggestGenderGirl: 'Girl',
  suggestPoolNote:
    'The characters come from the name lists of a test-data generator (@faker-js/faker, 278 sample names), not from name statistics: the pool is a starting point, not a census.',
  suggestGenderNote:
    "Boy and girl only leave out characters that are clearly the other sex's. The labels are hand-set tendencies, not facts, and unreviewed.",
  suggestTies:
    '{ties} of the {evaluated} names tie at {top}, so the order inside the tie is a tie-break, not a score: first the characters that more traditions back (radical, sound, meaning), then the ones given names use more, then the character code. No character repeats in the list.',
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
  suggestGender: '适用性别',
  suggestGenderAuto: '跟随命盘（{now}）',
  suggestGenderAny: '不限',
  suggestGenderBoy: '男孩',
  suggestGenderGirl: '女孩',
  suggestPoolNote:
    '候选字取自一个测试数据生成库的姓名表（@faker-js/faker，278 个示例名），不是人名统计：只是起点，不是普查。',
  suggestGenderNote:
    '选男孩或女孩时，只去掉明显属于另一性别的字。标签是手工定的倾向，不是事实，也未经审校。',
  suggestTies:
    '共评分 {evaluated} 个，其中 {ties} 个并列 {top} 分，所以并列内部的顺序只是排序规则，不是分数：先看字的五行有几派支持（部首、字音、字义），再看人名常用程度，最后按字的编码。列表中的字不重复。',
};

export const suggest = { en, zh };
