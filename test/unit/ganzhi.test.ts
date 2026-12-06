import { describe, expect, it } from 'vitest';
import {
  dayIndex,
  dayPillar,
  hourBranch,
  hourStem,
  jdn,
  monthBranch,
  monthStem,
  pillarName,
  yearPillar,
} from '../../src/engine/ganzhi';

describe('jdn', () => {
  it('matches known anchors', () => {
    expect(jdn(2000, 1, 1)).toBe(2451545);
    expect(jdn(1970, 1, 1)).toBe(2440588);
  });
});

describe('day pillar', () => {
  it('2000-01-01 is 戊午 (index 54)', () => {
    expect(dayIndex(jdn(2000, 1, 1))).toBe(54);
    expect(pillarName(dayPillar(2000, 1, 1))).toBe('戊午');
  });

  it('2024-06-15 is 庚戌 and the next day 辛亥', () => {
    expect(pillarName(dayPillar(2024, 6, 15))).toBe('庚戌');
    expect(pillarName(dayPillar(2024, 6, 16))).toBe('辛亥');
  });

  it('advances by exactly one per day over 1900-2100', () => {
    const end = Date.UTC(2100, 11, 31);
    let prev = -1;
    for (let t = Date.UTC(1900, 0, 1); t <= end; t += 86_400_000) {
      const d = new Date(t);
      const idx = dayIndex(jdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()));
      if (prev >= 0) expect(idx).toBe((prev + 1) % 60);
      prev = idx;
    }
  });
});

describe('year pillar', () => {
  it.each([
    [1984, '甲子'],
    [2000, '庚辰'],
    [2024, '甲辰'],
  ])('%i is %s', (year, name) => {
    expect(pillarName(yearPillar(year))).toBe(name);
  });
});

describe('五虎遁 (month stem)', () => {
  // 甲己之年丙作首, 乙庚之岁戊为头, 丙辛之岁寻庚上, 丁壬壬寅顺水流, 戊癸甲寅好追求
  it.each([
    [0, 2],
    [5, 2],
    [1, 4],
    [6, 4],
    [2, 6],
    [7, 6],
    [3, 8],
    [8, 8],
    [4, 0],
    [9, 0],
  ])('year stem %i -> 寅 month stem %i', (ys, expected) => {
    expect(monthStem(ys, 0)).toBe(expected);
  });

  it('month branch starts at 寅 and 子 is index 10', () => {
    expect(monthBranch(0)).toBe(2);
    expect(monthBranch(10)).toBe(0);
  });
});

describe('五鼠遁 (hour stem) and hour branch', () => {
  it('hour branch boundaries', () => {
    expect(hourBranch(23)).toBe(0);
    expect(hourBranch(0.5)).toBe(0);
    expect(hourBranch(1)).toBe(1);
    expect(hourBranch(12)).toBe(6);
    expect(hourBranch(22.99)).toBe(11);
  });

  it('子 hour stem per day stem: 甲己 -> 甲, 乙庚 -> 丙', () => {
    expect(hourStem(0, 0)).toBe(0);
    expect(hourStem(5, 0)).toBe(0);
    expect(hourStem(1, 0)).toBe(2);
    expect(hourStem(6, 0)).toBe(2);
  });

  it('2000-01-01 noon is 戊午', () => {
    const day = dayPillar(2000, 1, 1);
    const hb = hourBranch(12);
    expect(pillarName({ stem: hourStem(day.stem, hb), branch: hb })).toBe('戊午');
  });
});
