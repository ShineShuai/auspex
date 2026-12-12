// Messages for: place search. Owner: Dev A. Add keys here only; zh is typed against en
// (a missing or extra key fails the build) and keys must be unique across all message files.
const en = {
  citySearch: 'Search a city',
  citySearchHint: 'Type a city name (English or 中文)',
  cityLoading: 'Loading the city list…',
  cityNone: 'No city found. Choose “Custom…” and enter the longitude and zone.',
  cityLoadFailed:
    'The city list could not be loaded. Check the connection and retry, or choose “Custom…” and enter the longitude and zone.',
  cityRetry: 'Retry',
  cityChosen: 'City: {name}',
  cityFallback: 'City #{id}',
  cityAttribution: 'City data © GeoNames (CC BY 4.0).',
  learnTitle: 'Data sources and credits',
  learnCities:
    'Places: GeoNames (geonames.org, CC BY 4.0) through the geonamescache package: every city of China, Hong Kong, Macao and Taiwan and every other city of 100,000 people or more. All of mainland China uses Asia/Shanghai (Beijing time), including Xinjiang, because birth records use Beijing time.',
  learnLunar:
    'Lunar calendar: computed by tools/gen_lunar.py (apparent new moons, the leap month is the first month without a principal term), lunar years 1899–2100 and checked against lunar-typescript. Before 1929 the official calendar used Beijing local mean time, so a month start can differ by one day from historical almanacs.',
  learnSolar:
    'Solar terms: computed by tools/gen_jieqi.py from the ERFA ephemeris, 1900–2100; after 2026 they rest on a predicted delta-T and can be off by minutes.',
} as const;

const zh: Record<keyof typeof en, string> = {
  citySearch: '搜索城市',
  citySearchHint: '输入城市名（中文或英文）',
  cityLoading: '正在加载城市列表…',
  cityNone: '没有找到城市。请选择“自定义…”并填写经度与时区。',
  cityLoadFailed: '城市列表加载失败。请检查网络后重试，或选择“自定义…”并填写经度与时区。',
  cityRetry: '重试',
  cityChosen: '城市：{name}',
  cityFallback: '城市 #{id}',
  cityAttribution: '城市数据 © GeoNames（CC BY 4.0）。',
  learnTitle: '数据来源与致谢',
  learnCities:
    '地点：GeoNames（geonames.org，CC BY 4.0），经 geonamescache 包提供：中国大陆、香港、澳门、台湾的全部城市，以及其他国家人口十万以上的城市。中国大陆（含新疆）统一使用 Asia/Shanghai（北京时间），因为出生记录采用北京时间。',
  learnLunar:
    '农历：由 tools/gen_lunar.py 计算（视朔望、闰月为首个无中气的月），覆盖农历 1899–2100 年，并与 lunar-typescript 逐日核对。1929 年前官方历法使用北京地方平时，个别月首可能与历史历书相差一天。',
  learnSolar:
    '节气：由 tools/gen_jieqi.py 依据 ERFA 星历计算（1900–2100）；2026 年之后基于预测的 ΔT，可能相差数分钟。',
};

export const cities = { en, zh };
