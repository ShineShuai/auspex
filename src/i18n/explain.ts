import { branchChar, stemChar } from '../engine/ganzhi';
import type { Step } from '../engine/receipt';
import { bandName, elementName, relationKindName } from './glossary';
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
  tiaohouClassic: {
    zh: '月支{branch}，日干{day}：《穷通宝鉴》表列 {stems}，首选{need}。',
    en: 'Month branch {branch}, day stem {day}: the 穷通宝鉴 table lists {stems}; the first, {need}, counts.',
  },
  extras: {
    zh: '纳音按六十甲子每两柱一组查出；空亡由各柱所在的旬得出；十二长生以日主和各柱本身的天干，查其在各柱地支的位置；胎元为月柱天干进一、地支进三；命宫由月支与时支推出。',
    en: "Nayin comes from the sixty-cycle in pairs; the void branches from the ten-day group (旬) of each pillar; the life stages from the day master and from each pillar's own stem against each branch; the conception pillar is the month stem one on and the month branch three on; the life palace comes from the month and hour branches.",
  },
  tiaohouRevealed: {
    zh: '月支{branch}，日干{day}：《穷通宝鉴》表首选{stem}，命盘天干已透出，所以不再取。',
    en: 'Month branch {branch}, day stem {day}: the 穷通宝鉴 table names {stem} first and the chart already shows it among its heavenly stems, so it is not asked for.',
  },
  tiaohouDisputed: {
    zh: '月支{branch}，日干{day}：《穷通宝鉴》表首选{table}，另一版本首选{edition}；两个来源不一致，所以这里不取任何五行。',
    en: 'Month branch {branch}, day stem {day}: the 穷通宝鉴 table names {table} first, an edition names {edition}; two sources differ, so no element counts.',
  },
  relations: {
    zh: '合冲刑害：共 {count} 项（{kinds}）。合只列出，不作化合处理。',
    en: 'Relations among the pillars: {count} found ({kinds}). Combinations are listed, not transformed.',
  },
  luck: {
    zh: '大运{dir}行（{method}）：出生时刻与{target}的节相距 {gap} 分钟，折算 {age} 后起运，约 {start}{approx}。',
    en: 'Luck pillars run {dir} ({method}): {gap} minutes to the {target} 节, i.e. {age}, so the first pillar starts around {start}{approx}.',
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
    case 'extras':
      return T.extras[lang];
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
      if (step.rule === 'tiaohou-qiongtong-disputed') {
        return fmt(T.tiaohouDisputed[lang], {
          branch: branchChar(num(i.monthBranch)),
          day: stemChar(num(i.dayStem)),
          table: nums(o.classic).slice(0, 1).map(stemChar).join(''),
          edition: nums(o.edition).map(stemChar).join(''),
        });
      }
      if (step.rule === 'tiaohou-qiongtong-revealed') {
        return fmt(T.tiaohouRevealed[lang], {
          branch: branchChar(num(i.monthBranch)),
          day: stemChar(num(i.dayStem)),
          stem: nums(o.classic).slice(0, 1).map(stemChar).join(''),
        });
      }
      if (step.rule === 'tiaohou-qiongtong') {
        return fmt(T.tiaohouClassic[lang], {
          branch: branchChar(num(i.monthBranch)),
          day: stemChar(num(i.dayStem)),
          stems: nums(o.classic).map(stemChar).join('、'),
          need: needs.map((e) => elementName(lang, e)).join('、'),
        });
      }
      return fmt(T.tiaohou[lang], {
        branch: branchChar(num(i.monthBranch)),
        t: num(o.temperature),
        need,
      });
    }
    case 'relations': {
      const kinds = Array.isArray(o.kinds)
        ? o.kinds.map((k) => relationKindName(lang, k as never))
        : [];
      return fmt(T.relations[lang], {
        count: num(o.count),
        kinds:
          kinds.length > 0
            ? kinds.join(lang === 'zh' ? '、' : ', ')
            : lang === 'zh'
              ? '无'
              : 'none',
      });
    }
    case 'luck': {
      const age = rec(o.startAge);
      const start = rec(o.start);
      const forward = o.forward === true;
      const ageText =
        lang === 'zh'
          ? `${num(age.years)}岁${num(age.months)}个月${num(age.days)}天${num(age.hours)}小时`
          : `${num(age.years)} y ${num(age.months)} m ${num(age.days)} d ${num(age.hours)} h`;
      return fmt(T.luck[lang], {
        dir: forward ? (lang === 'zh' ? '顺' : 'forward') : lang === 'zh' ? '逆' : 'reverse',
        method:
          step.rule === 'luck-precise'
            ? lang === 'zh'
              ? '精确折算'
              : 'exact fraction'
            : step.rule === 'luck-days'
              ? lang === 'zh'
                ? '按日与时辰折算'
                : 'by days and 时辰'
              : lang === 'zh'
                ? '按分钟折算'
                : 'by minutes',
        target: forward
          ? lang === 'zh'
            ? '下一个'
            : 'next'
          : lang === 'zh'
            ? '上一个'
            : 'previous',
        gap: num(o.gapMinutes),
        age: ageText,
        start: `${num(start.y)}-${pad(num(start.mo))}-${pad(num(start.d))}`,
        approx:
          o.approximate === true
            ? lang === 'zh'
              ? '（时辰未知，取正午，仅供参考）'
              : ' (hour unknown: noon assumed, approximate)'
            : '',
      });
    }
    default:
      return step.id;
  }
}
