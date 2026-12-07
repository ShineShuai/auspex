/** Small built-in place list (approximate coordinates) until the GeoNames dataset arrives in M5. */
export interface Place {
  id: string;
  zh: string;
  en: string;
  lon: number;
  /** Zone of the recorded clock. All of mainland China uses Asia/Shanghai (Beijing time). */
  tz: string;
}

export const PLACES: readonly Place[] = [
  { id: 'beijing', zh: '北京', en: 'Beijing', lon: 116.41, tz: 'Asia/Shanghai' },
  { id: 'shanghai', zh: '上海', en: 'Shanghai', lon: 121.47, tz: 'Asia/Shanghai' },
  { id: 'guangzhou', zh: '广州', en: 'Guangzhou', lon: 113.26, tz: 'Asia/Shanghai' },
  { id: 'shenzhen', zh: '深圳', en: 'Shenzhen', lon: 114.06, tz: 'Asia/Shanghai' },
  { id: 'chengdu', zh: '成都', en: 'Chengdu', lon: 104.07, tz: 'Asia/Shanghai' },
  { id: 'chongqing', zh: '重庆', en: 'Chongqing', lon: 106.55, tz: 'Asia/Shanghai' },
  { id: 'wuhan', zh: '武汉', en: 'Wuhan', lon: 114.31, tz: 'Asia/Shanghai' },
  { id: 'xian', zh: '西安', en: "Xi'an", lon: 108.94, tz: 'Asia/Shanghai' },
  { id: 'harbin', zh: '哈尔滨', en: 'Harbin', lon: 126.64, tz: 'Asia/Shanghai' },
  { id: 'lhasa', zh: '拉萨', en: 'Lhasa', lon: 91.12, tz: 'Asia/Shanghai' },
  { id: 'urumqi', zh: '乌鲁木齐', en: 'Urumqi', lon: 87.62, tz: 'Asia/Shanghai' },
  { id: 'hongkong', zh: '香港', en: 'Hong Kong', lon: 114.17, tz: 'Asia/Hong_Kong' },
  { id: 'taipei', zh: '台北', en: 'Taipei', lon: 121.56, tz: 'Asia/Taipei' },
  { id: 'singapore', zh: '新加坡', en: 'Singapore', lon: 103.82, tz: 'Asia/Singapore' },
  { id: 'tokyo', zh: '东京', en: 'Tokyo', lon: 139.69, tz: 'Asia/Tokyo' },
  { id: 'sydney', zh: '悉尼', en: 'Sydney', lon: 151.21, tz: 'Australia/Sydney' },
  { id: 'london', zh: '伦敦', en: 'London', lon: -0.13, tz: 'Europe/London' },
  { id: 'frankfurt', zh: '法兰克福', en: 'Frankfurt', lon: 8.68, tz: 'Europe/Berlin' },
  { id: 'newyork', zh: '纽约', en: 'New York', lon: -74.01, tz: 'America/New_York' },
  {
    id: 'sanfrancisco',
    zh: '旧金山',
    en: 'San Francisco',
    lon: -122.42,
    tz: 'America/Los_Angeles',
  },
];

export const placeById = (id: string): Place | undefined => PLACES.find((p) => p.id === id);
