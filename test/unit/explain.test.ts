import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { DEFAULT_SELECTION, evaluate } from '../../src/engine/modules';
import { explain, fmtOffset, fmtUtc } from '../../src/i18n/explain';

describe('receipt explanations', () => {
  const rules = [
    { solar: 'true', rollover: '23' },
    { solar: 'mean', rollover: '00' },
    { solar: 'civil', rollover: '23' },
  ] as const;

  it.each(rules)('every step has a zh and en sentence for %o', (r) => {
    const a = analyze(
      { date: '1988-07-01', time: '13:30', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
      r,
    );
    if (a.status !== 'ok') throw new Error(a.status);
    expect(a.trace.map((s) => s.id)).toEqual(['resolve', 'month', 'clock', 'day-hour']);
    for (const step of a.trace) {
      for (const lang of ['zh', 'en'] as const) {
        const text = explain(step, lang);
        expect(text.length, `${step.id}/${lang}`).toBeGreaterThan(20);
        expect(text, `${step.id}/${lang}`).not.toMatch(/undefined|NaN|\{\w+\}/);
        expect(text).not.toBe(step.id);
      }
    }
  });

  it('module steps explain in both languages, with element names and no placeholders', () => {
    const a = analyze(
      { date: '1990-06-15', time: '12:00', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
      { solar: 'true', rollover: '23' },
    );
    if (a.status !== 'ok') throw new Error(a.status);
    const ev = evaluate(
      {
        pillars: a.result.pillars,
        hourKnown: true,
        birth: { utcMs: a.utcMs, localMs: a.localMs, gender: 'm' },
      },
      DEFAULT_SELECTION,
    );
    const steps = ev.order.flatMap((id) => ev.results[id]?.trace ?? []);
    expect(steps.map((s) => s.id)).toEqual([
      'tally',
      'strength',
      'fuyi',
      'tiaohou',
      'relations',
      'extras',
      'luck',
    ]);
    for (const step of steps) {
      for (const lang of ['zh', 'en'] as const) {
        const text = explain(step, lang);
        expect(text, `${step.id}/${lang}`).not.toMatch(/undefined|NaN|\{\w+\}/);
        expect(text).not.toBe(step.id);
        expect(text.length).toBeGreaterThan(20);
      }
    }
    expect(explain(steps[2] as never, 'zh')).toMatch(/[木火土金水]/);
    expect(explain(steps[3] as never, 'en')).toMatch(/Month branch \S/);
  });

  it('luck receipts name the start method: minutes, exact fraction, days and 时辰', () => {
    const a = analyze(
      { date: '1995-06-15', time: '12:00', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
      { solar: 'true', rollover: '23' },
    );
    if (a.status !== 'ok') throw new Error(a.status);
    const birth = {
      utcMs: Date.UTC(1995, 5, 15, 4, 0),
      localMs: Date.UTC(1995, 5, 15, 12, 0),
      gender: 'm',
    } as const;
    const wording = {
      minutes: { en: 'by minutes', zh: '按分钟折算' },
      precise: { en: 'exact fraction', zh: '精确折算' },
      days: { en: 'by days and 时辰', zh: '按日与时辰折算' },
    } as const;
    for (const start of ['minutes', 'precise', 'days'] as const) {
      const ev = evaluate(
        { pillars: a.result.pillars, hourKnown: true, birth },
        { enabled: ['luck'], params: { luck: { start } } },
      );
      const step = ev.results.luck?.trace[0];
      if (!step) throw new Error('no luck step');
      expect(step.rule).toBe(`luck-${start}`);
      expect(explain(step, 'en')).toContain(wording[start].en);
      expect(explain(step, 'zh')).toContain(wording[start].zh);
    }
  });

  it('explains a disputed 穷通宝鉴 cell, where the method asks for nothing, in both languages', () => {
    const step = {
      id: 'tiaohou',
      rule: 'tiaohou-qiongtong-disputed',
      in: { monthBranch: 8, dayStem: 0 },
      out: { temperature: 0, needs: [], classic: [6, 3, 9], edition: [3, 6] },
    };
    expect(explain(step as never, 'en')).toBe(
      'Month branch 申, day stem 甲: the 穷通宝鉴 table names 庚 first, an edition names 丁庚; two sources differ, so no element counts.',
    );
    expect(explain(step as never, 'zh')).toContain('两个来源不一致');
  });

  it('formats times and offsets', () => {
    expect(fmtUtc(Date.UTC(2024, 1, 4, 8, 27, 8))).toBe('2024-02-04 08:27:08');
    expect(fmtOffset(8 * 3_600_000)).toBe('+08:00');
    expect(fmtOffset(-5 * 3_600_000)).toBe('-05:00');
    expect(fmtOffset((8 * 3600 + 5 * 60 + 43) * 1000)).toBe('+08:05:43');
  });

  it('a DST-era birth explains the standard offset, not the DST clock', () => {
    const a = analyze(
      { date: '1988-07-01', time: '13:30', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
      { solar: 'civil', rollover: '23' },
    );
    if (a.status !== 'ok') throw new Error(a.status);
    const text = explain(a.trace[0] as never, 'en');
    expect(text).toContain('UTC+08:00');
    expect(text).toContain('1988-07-01 04:30:00 UTC');
  });
});
