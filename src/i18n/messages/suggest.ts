// Messages for: suggest. Owner: Dev B. zh is typed against en: a missing or extra key fails the build.
const en = {
  suggestTitle: 'Suggest names',
  suggestLength: 'Characters in the given name',
  suggestOne: '1',
  suggestTwo: '2',
  suggestCount: 'How many',
  suggestCandidates: 'Characters to choose from',
  suggestCandNames: 'the 500 that names use most',
  suggestCandCommon: 'the commonest (GB 2312 level 1 and those that names use)',
  suggestCandAll: 'all 8,105 characters of the national standard list',
  suggestLuck: 'Meaning (吉凶)',
  suggestLuckAny: 'Any',
  suggestLuckJi: '吉 only',
  suggestLuckNotXiong: 'Not 凶',
  suggestLuckStats: '{name}: {total} characters, 吉 {ji}, 凶 {xiong}, no data {unrated}.',
  suggestLuckNote:
    '吉 comes from the character lists of zidian.txcx.com, kangxizidian.cn and babyname/fate; ' +
    '凶 from babyname/fate and the built-in avoid-list. A character without data is not 吉. ' +
    'Preferred characters are not filtered; preferred pinyin is.',
  suggestRun: 'Suggest',
  suggestLive: 'Auto-update on prefer / avoid',
  suggestStale: 'The inputs changed since this search. Press Suggest again.',
  suggestRunning: 'Searching…',
  suggestNeedChart: 'Suggestions need a chart. Enter a birth on the Chart page.',
  suggestNeedSurname: 'Enter a valid surname first.',
  suggestResult:
    '{n} names from a pool of {pool} characters ({evaluated} names ranked in {ms} ms).',
  suggestUse: 'Use',
  suggestNone: 'No name could be scored.',
  suggestUnmet:
    'No character meets {terms}: it is not among the chosen characters, or a filter or the avoid-list leaves it out.',
  suggestError: 'The search failed: {message}',
  suggestSeenMen: '{n}+ people, {share}% men',
  suggestSeenWomen: '{n}+ people, {share}% women',
  suggestSeenTip:
    'How many people have this given name in the Guangdong data, and how many of them are men or women (rounded). Not every good name is in it.',
  suggestEvidenceNote:
    'A count means that the name exists in the Guangdong data of Pan et al. (AAAI 2023): the given names of company registrants, mostly adults, with the numbers of men and women. Among equal scores those names come first, and with boy or girl a name that at least 80% of the people with it are of the other sex is left out, whatever its characters say. A name without a count may still be a good one.',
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
    '{ties} of the {evaluated} names tie at {top}, so the order inside the tie is a tie-break, not a score: first the names that exist in the Guangdong data (those with a count; with boy or girl, those that more of that sex have first), then the characters that more people carry in their names (born 2000 to 2008), then the ones that more traditions back (radical, sound, meaning), then the character code. No character repeats in the list.',
} as const;

const zh: Record<keyof typeof en, string> = {
  suggestTitle: '推荐名字',
  suggestLength: '名的字数',
  suggestOne: '1',
  suggestTwo: '2',
  suggestCount: '数量',
  suggestCandidates: '备选字',
  suggestCandNames: '人名最常用的 500 个字',
  suggestCandCommon: '常用字（GB 2312 一级字和人名用字）',
  suggestCandAll: '通用规范汉字表的全部 8105 个字',
  suggestLuck: '字义吉凶',
  suggestLuckAny: '不限',
  suggestLuckJi: '只用吉字',
  suggestLuckNotXiong: '排除凶字',
  suggestLuckStats: '{name}：共 {total} 字，吉 {ji}，凶 {xiong}，无数据 {unrated}。',
  suggestLuckNote:
    '“吉”取自 zidian.txcx.com、kangxizidian.cn 和 babyname/fate 的字表；' +
    '“凶”取自 babyname/fate 和内置的忌用字表。无数据的字不算吉字。偏好汉字不受此筛选限制，偏好拼音受限。',
  suggestRun: '推荐',
  suggestLive: '偏好/避讳改动后自动更新',
  suggestStale: '搜索之后输入已改变，请重新点击“推荐”。',
  suggestRunning: '搜索中…',
  suggestNeedChart: '推荐需要命盘。请先在“命盘”页输入出生信息。',
  suggestNeedSurname: '请先输入有效的姓。',
  suggestResult: '从 {pool} 个字中选出 {n} 个名字（共比较 {evaluated} 个名字，用时 {ms} 毫秒）。',
  suggestUse: '使用',
  suggestNone: '没有可评分的名字。',
  suggestUnmet: '没有满足 {terms} 的字：不在备选字中，或被筛选条件、避讳排除。',
  suggestError: '搜索失败：{message}',
  suggestSeenMen: '{n} 人以上，男 {share}%',
  suggestSeenWomen: '{n} 人以上，女 {share}%',
  suggestSeenTip:
    '广东数据里叫这个名字的人数，以及其中男女各占多少（取整）。不在数据里的名字不一定不好。',
  suggestEvidenceNote:
    '有人数的名字，在 Pan 等人（AAAI 2023）的广东数据里真实存在：数据取自企业登记人员的名字，多为成年人，并附男女人数。得分相同时这些名字排在前面；选男孩或女孩时，如果叫这个名字的人至少 80% 是另一性别，无论字本身怎样，都不列出。没有人数的名字也可能是好名字。',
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
    '共比较 {evaluated} 个名字，其中 {ties} 个并列 {top} 分，所以并列内部的顺序只是排序规则，不是分数：先看名字是否真实存在于广东数据（有人数的；选男孩或女孩时，该性别占比更高的在前），再看字出现在名字里的人数（2000 至 2008 年出生），再看字的五行有几派支持（部首、字音、字义），最后按字的编码。列表中的字不重复。',
};

export const suggest = { en, zh };
