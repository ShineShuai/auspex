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
    'The characters, their order and their use by boys and girls come from the name database ChineseNames (Bao, 2021; CC BY-NC-SA, non-commercial use): how many of the people born 2000 to 2008 carry each character in a given name, and the share of boys and girls among everyone born 1930 to 2008 (about 1.2 billion people).',
  suggestGenderNote:
    'Boy and girl leave out the characters that at least 80% of the people who carry them in a given name have in common as the other sex. Chinese given names are mostly neutral: a character that is left in can still suit one sex better.',
  suggestTies:
    '{ties} of the {evaluated} names tie at {top}, so the order inside the tie is a tie-break, not a score: first the characters that more people carry in their names (born 2000 to 2008), then the ones that more traditions back (radical, sound, meaning), then the character code. No character repeats in the list.',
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
    '候选字、顺序和男女用字倾向取自姓名数据库 ChineseNames（Bao, 2021；CC BY-NC-SA，仅限非商业使用）：2000 至 2008 年出生的人里有多少人名字带这个字，以及 1930 至 2008 年出生的约 12 亿人中男女各占多少。',
  suggestGenderNote:
    '选男孩或女孩时，去掉“带这个字的人里至少 80% 是另一性别”的字。留下的字不等于男女通用：仍可能更适合某一性别。',
  suggestTies:
    '共评分 {evaluated} 个，其中 {ties} 个并列 {top} 分，所以并列内部的顺序只是排序规则，不是分数：先看字出现在名字里的人数（2000 至 2008 年出生），再看字的五行有几派支持（部首、字音、字义），最后按字的编码。列表中的字不重复。',
};

export const suggest = { en, zh };
