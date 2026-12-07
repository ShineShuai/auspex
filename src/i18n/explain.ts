import { branchChar } from '../engine/ganzhi';
import type { Step } from '../engine/receipt';
import { bandName, elementName } from './glossary';
import { fmt, type Lang } from './index';

const rec = (x: unknown): Record<string, unknown> =>
  typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {};
const num = (x: unknown): number => (typeof x === 'number' ? x : Number.NaN);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const pad = (n: number): string => String(n).padStart(2, '0');

/** 'YYYY-MM-DD HH:MM:SS' of an instant read as UTC fields (also used for adjusted clock readings). */
export function fmtUtc(ms: number): string {
  const d = new Date(ms);
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/** '+08:00' (seconds appended only when the offset has them, e.g. local mean time). */
export function fmtOffset(ms: number): string {
  const sign = ms < 0 ? '-' : '+';
  const total = Math.round(Math.abs(ms) / 1000);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  return `${sign}${pad(h)}:${pad(m)}${s ? `:${pad(s)}` : ''}`;
}

const T = {
  resolve: {
    zh: '记录的钟表时间 {local}（{tz}）→ UTC {utc}（{kind}）。民用时所用标准偏移：UTC{off}。',
    en: 'Recorded clock {local} in {tz} → {utc} UTC ({kind}). Standard offset for the civil clock: UTC{off}.',
  },
  kind: {
    ok: { zh: '无歧义', en: 'unambiguous' },
    gap: { zh: '按你的选择解读', en: 'read as you chose' },
    ambiguous: { zh: '按你的选择解读', en: 'read as you chose' },
  },
  month: {
    zh: '出生时刻之前最近的节是{jie}（{start} UTC），下一个月自 {end} UTC 起，故月柱为{month}；年柱以立春为界（八字年 {year}）。',
    en: 'The last 节 before this instant is {jie} at {start} UTC (the next month starts {end} UTC), so the month pillar is {month}; the year pillar changes at 立春 (BaZi year {year}).',
  },
  clock: {
    'solar-true': {
      zh: '日柱与时柱按真太阳时：UTC + 经度/15 小时 + 均时差 → {adj}。',
      en: 'Day and hour use true solar time: UTC + longitude/15 h + equation of time → {adj}.',
    },
    'solar-mean': {
      zh: '日柱与时柱按平太阳时：UTC + 经度/15 小时 → {adj}。',
      en: 'Day and hour use mean solar time: UTC + longitude/15 h → {adj}.',
    },
    'solar-civil': {
      zh: '日柱与时柱按民用时（标准时间，已去除夏令时）→ {adj}。',
      en: 'Day and hour use the civil clock (standard time, DST removed) → {adj}.',
    },
  },
  dayHour: {
    'rollover-23': {
      zh: '23:00 换日，晚子时的时干取次日。日柱 {day}，时柱 {hour}（校正后时钟 {h} 时）。',
      en: 'The day changes at 23:00; late 子 takes the next day’s hour stem. Day pillar {day}, hour pillar {hour} (adjusted clock {h} h).',
    },
    'rollover-00': {
      zh: '00:00 换日，晚子时的时干取次日。日柱 {day}，时柱 {hour}（校正后时钟 {h} 时）。',
      en: 'The day changes at midnight; late 子 still takes the next day’s hour stem. Day pillar {day}, hour pillar {hour} (adjusted clock {h} h).',
    },
  },
  tally: {
    zh: '五行统计（{n} 个字；{layers}）：{list}。',
    en: 'Element tally over {n} characters ({layers}): {list}.',
  },
  strength: {
    zh: '日主属{dm}。扶助（同类 + 印）{s}，耗泄 {d} → 得分 {score} / 100：{band}{border}。',
    en: 'The day master is {dm}. Support (same element + resource) {s} vs drain {d} → score {score} / 100: {band}{border}.',
  },
  fuyi: {
    'fuyi-weak': {
      zh: '命局偏弱，宜扶助：宜 {useful}；忌 {avoid}{bal}。',
      en: 'The chart leans weak, so support helps. Useful: {useful}. Avoid: {avoid}{bal}.',
    },
    'fuyi-strong': {
      zh: '命局偏强，宜耗泄：宜 {useful}；忌 {avoid}{bal}。',
      en: 'The chart leans strong, so draining helps. Useful: {useful}. Avoid: {avoid}{bal}.',
    },
  },
  tiaohou: {
    zh: '月支{branch}，季节寒暖 {t}（−3 寒 … +3 热）：{need}。',
    en: 'Month branch {branch}, seasonal temperature {t} (−3 cold … +3 hot): {need}.',
  },
} as const;

const nums = (x: unknown): number[] => (Array.isArray(x) ? x.map(num) : []);

/** One human-readable sentence for a receipt step, in the requested language. */
export function explain(step: Step, lang: Lang): string {
  const i = rec(step.in);
  const o = rec(step.out);
  switch (step.id) {
    case 'resolve': {
      const kind = str(o.kind) as keyof typeof T.kind;
      return fmt(T.resolve[lang], {
        local: fmtUtc(num(i.localMs)),
        tz: str(i.tz),
        utc: fmtUtc(num(o.utcMs)),
        kind: (T.kind[kind] ?? T.kind.ok)[lang],
        off: fmtOffset(num(o.civilOffsetMs)),
      });
    }
    case 'month':
      return fmt(T.month[lang], {
        jie: str(o.jie),
        start: fmtUtc(num(o.start) * 1000),
        end: fmtUtc(num(o.end) * 1000),
        month: str(o.month),
        year: num(i.baziYear),
      });
    case 'clock': {
      const t = T.clock[step.rule as keyof typeof T.clock];
      return t ? fmt(t[lang], { adj: fmtUtc(num(o.adjustedMs)) }) : step.rule;
    }
    case 'day-hour': {
      const t = T.dayHour[step.rule as keyof typeof T.dayHour];
      return t
        ? fmt(t[lang], {
            day: str(o.day),
            hour: str(o.hour),
            h: num(i.hoursOfDay).toFixed(2),
          })
        : step.rule;
    }
    case 'tally': {
      const raw = nums(o.raw);
      const w = nums(o.weighted);
      const on = [
        i.hidden === true ? (lang === 'zh' ? '藏干' : 'hidden stems') : '',
        num(i.monthK) > 1 ? `${lang === 'zh' ? '月令' : 'month'} ×${num(i.monthK)}` : '',
        i.seasonal === true ? '旺相休囚死' : '',
      ].filter(Boolean);
      const sep = lang === 'zh' ? '、' : ', ';
      return fmt(T.tally[lang], {
        n: num(i.pillars) * 2,
        layers: on.length > 0 ? on.join(sep) : lang === 'zh' ? '原始计数' : 'raw count',
        list: w
          .map(
            (v, e) =>
              `${elementName(lang, e)} ${v.toFixed(1)}${i.hidden === true || num(i.monthK) > 1 || i.seasonal === true ? '' : ` (${raw[e] ?? 0})`}`,
          )
          .join(sep),
      });
    }
    case 'strength':
      return fmt(T.strength[lang], {
        dm: elementName(lang, num(i.dmElement)),
        s: num(i.support).toFixed(2),
        d: num(i.drain).toFixed(2),
        score: num(o.score).toFixed(1),
        band: bandName(lang, num(o.band)),
        border: o.borderline === true ? (lang === 'zh' ? '（临界）' : ' (borderline)') : '',
      });
    case 'fuyi': {
      const t = T.fuyi[step.rule as keyof typeof T.fuyi];
      const names = (x: unknown) =>
        nums(x)
          .map((e) => elementName(lang, e))
          .join(lang === 'zh' ? '、' : ', ');
      return t
        ? fmt(t[lang], {
            useful: names(o.useful),
            avoid: names(o.avoid),
            bal:
              o.balanced === true
                ? lang === 'zh'
                  ? '（命局中和，作用较弱）'
                  : ' (balanced: mild effect)'
                : '',
          })
        : step.rule;
    }
    case 'tiaohou': {
      const needs = nums(o.needs);
      const need =
        needs.length > 0
          ? lang === 'zh'
            ? `宜${needs.map((e) => elementName(lang, e)).join('、')}`
            : `${needs.map((e) => elementName(lang, e)).join(', ')} helps`
          : lang === 'zh'
            ? '无寒暖需求'
            : 'no temperature need';
      return fmt(T.tiaohou[lang], {
        branch: branchChar(num(i.monthBranch)),
        t: num(o.temperature),
        need,
      });
    }
    default:
      return step.id;
  }
}
