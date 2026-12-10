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
  lunarEarly: '1929 年之前，农历月首可能与历史历书相差一天。',
};

export const lunar = { en, zh };
