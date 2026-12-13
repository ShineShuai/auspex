// Messages for: lunar-calendar input. Owner: Dev A. Add keys here only; zh is typed against en
// (a missing or extra key fails the build) and keys must be unique across all message files.
const en = {
  calendarLabel: 'Calendar',
  calSolar: 'Gregorian',
  calLunar: 'Lunar (农历)',
  lunarYear: 'Lunar year',
  lunarMonth: 'Month',
  lunarDay: 'Day',
  lunarLeap: 'Leap month (闰)',
  lunarLeapMark: ' (leap)',
  lunarMonthNames: '1,2,3,4,5,6,7,8,9,10,11,12',
  lunarDayNames:
    '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30',
  lunarAsSolar: '= {date} (Gregorian)',
  lunarShow: 'Lunar: year {year}, month {month}{leap}, day {day}',
  lunarInvalid: 'This lunar date does not exist. Check the year (1899–2100), month and day.',
  lunarOutside: 'This date is outside the lunar calendar (1899-02-10 to 2101-01-28).',
  finderTitle: 'Find the date from the four pillars (八字反推)',
  finderIntro:
    'Choose the four pillars to list every clock reading between 1900 and 2100 whose chart has them, under the place and the time rules of this chart. It starts from the current chart, so it also shows the other dates with the same pillars.',
  finderHourUnknown: 'Hour unknown',
  finderUses: 'Searched at {lon}°E, zone {tz}.',
  finderCount: '{n} range(s) found',
  finderRange: '{from} to {to}',
  finderUse: 'Use this date',
  finderNone: 'No clock reading between 1900 and 2100 gives these pillars.',
  finderMonthImpossible:
    'No date has this month pillar in this year: the month stem must follow the year stem (五虎遁).',
  finderHourImpossible:
    'No date has this hour pillar on this day: the hour stem must follow the day stem (五鼠遁).',
  finderClock:
    'This reading is skipped or repeated by the clock (daylight saving): check it after using it.',
  lunarEarly:
    'Before 1929 a lunar month can start a day earlier or later than in historical almanacs.',
} as const;

const zh: Record<keyof typeof en, string> = {
  calendarLabel: '历法',
  calSolar: '公历',
  calLunar: '农历',
  lunarYear: '农历年',
  lunarMonth: '月',
  lunarDay: '日',
  lunarLeap: '闰月',
  lunarLeapMark: '闰',
  lunarMonthNames: '正月,二月,三月,四月,五月,六月,七月,八月,九月,十月,冬月,腊月',
  lunarDayNames:
    '初一,初二,初三,初四,初五,初六,初七,初八,初九,初十,十一,十二,十三,十四,十五,十六,十七,十八,十九,二十,廿一,廿二,廿三,廿四,廿五,廿六,廿七,廿八,廿九,三十',
  lunarAsSolar: '= 公历 {date}',
  lunarShow: '农历：{year}年{leap}{month}{day}',
  lunarInvalid: '这个农历日期不存在，请检查年份（1899–2100）、月份和日。',
  lunarOutside: '该日期超出农历范围（1899-02-10 至 2101-01-28）。',
  finderTitle: '由四柱反查日期（八字反推）',
  finderIntro:
    '选择四柱，列出 1900–2100 年间按本命盘的地点与时间规则得到这四柱的所有钟表时刻。默认从当前命盘开始，所以也会显示四柱相同的其他日期。',
  finderHourUnknown: '时辰未知',
  finderUses: '按东经 {lon}°、时区 {tz} 查找。',
  finderCount: '找到 {n} 个时间段',
  finderRange: '{from} 至 {to}',
  finderUse: '使用此日期',
  finderNone: '1900–2100 年间没有任何钟表时刻得到这四柱。',
  finderMonthImpossible: '这一年不可能有这个月柱：月干必须依年干推定（五虎遁）。',
  finderHourImpossible: '这一天不可能有这个时柱：时干必须依日干推定（五鼠遁）。',
  finderClock: '这个时刻被钟表跳过或重复（夏令时）：使用后请再核对。',
  lunarEarly: '1929 年之前，农历月首可能与历史历书相差一天。',
};

export const lunar = { en, zh };
