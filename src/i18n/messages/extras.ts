// Messages for: the pillar extras (纳音, 空亡, 十二长生, 胎元, 命宫). Owner: Dev A.
// zh is typed against en: a missing or extra key fails the build.
const en = {
  modExtras: 'Pillar extras (纳音 · 空亡 · 长生 · 胎元 · 命宫)',
  paramExtrasEarth: '戊 己 are born with',
  optExtrasEarthFire: 'Fire (火土同宫)',
  optExtrasEarthWater: 'Water (水土同宫)',
  hintExtrasEarthFire: '戊 is born in 寅 and 己 in 酉, like 丙 and 丁 (the usual rule).',
  hintExtrasEarthWater: '戊 is born in 申 and 己 in 卯, like 壬 and 癸.',
  extrasTitle: '纳音 · 空亡 · 十二长生',
  extrasNayin: 'Nayin (纳音)',
  extrasStar: 'Day master here (星运)',
  extrasOwn: 'Own stem here (自坐)',
  extrasVoid: 'Void branches (空亡)',
  extrasVoidDay: 'Void of the day 旬 (日空) {branches}: {hits}',
  extrasVoidYear: 'Void of the year 旬 (年空) {branches}: {hits}',
  extrasNone: 'no pillar',
  extrasTaiyuan: 'Conception (胎元)',
  extrasMinggong: 'Life palace (命宫)',
  extrasMinggongNeedsHour: 'The life palace needs the birth hour.',
  extrasNote:
    'A yin stem runs its stages backward (阴阳顺逆). 胎元 is the month stem one on and the month branch three on. 命宫 comes from the month and hour branches. 身宫 and 神煞 are not shown: the schools do not agree on them.',
} as const;

const zh: Record<keyof typeof en, string> = {
  modExtras: '纳音 · 空亡 · 长生 · 胎元 · 命宫',
  paramExtrasEarth: '戊己长生随',
  optExtrasEarthFire: '火（火土同宫）',
  optExtrasEarthWater: '水（水土同宫）',
  hintExtrasEarthFire: '戊长生在寅，己长生在酉，与丙丁同（通行）。',
  hintExtrasEarthWater: '戊长生在申，己长生在卯，与壬癸同。',
  extrasTitle: '纳音 · 空亡 · 十二长生',
  extrasNayin: '纳音',
  extrasStar: '星运（日主）',
  extrasOwn: '自坐',
  extrasVoid: '空亡',
  extrasVoidDay: '日空 {branches}：{hits}',
  extrasVoidYear: '年空 {branches}：{hits}',
  extrasNone: '无',
  extrasTaiyuan: '胎元',
  extrasMinggong: '命宫',
  extrasMinggongNeedsHour: '命宫需要出生时辰。',
  extrasNote:
    '阴干的十二长生逆行（阴阳顺逆）。胎元为月干进一、月支进三。命宫由月支与时支推出。身宫、神煞各派说法不一，此处不列。',
};

export const extras = { en, zh };
