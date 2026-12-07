import * as Astronomy from 'astronomy-engine';
import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import data from '../../data/jieqi.json';
import { termSeconds } from '../../src/engine/time/terms';

// JS-only verification of data/jieqi.json (generated offline by tools/gen_jieqi.py).
// Oracles are independent of the generator: lunar-typescript (SSS algorithm) and astronomy-engine.
const NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', 'DONG_ZHI',
]; // biome-ignore format: 12 per row
const DAY = 86_400;

describe('data/jieqi.json', () => {
  it('has the documented shape', () => {
    expect(data.from).toBe(1899);
    expect(data.to).toBe(2101);
    expect(data.t).toHaveLength((data.to - data.from + 1) * 24);
    expect(data.t.every(Number.isInteger)).toBe(true);
  });

  it('is strictly increasing with 14-16.5 day spacing between consecutive terms', () => {
    for (let i = 1; i < data.t.length; i++) {
      const gap = ((data.t[i] ?? 0) - (data.t[i - 1] ?? 0)) / DAY;
      expect(gap, `index ${i}`).toBeGreaterThan(14);
      expect(gap, `index ${i}`).toBeLessThan(16.5);
    }
  });

  it('2024 立春 falls in the minute 16:27 UTC+8 (HKO table lists 16:27)', () => {
    const beijing = termSeconds(2024, 2) + 8 * 3600;
    const d = new Date(beijing * 1000);
    expect([d.getUTCHours(), d.getUTCMinutes()]).toEqual([16, 27]);
  });

  it('agrees with lunar-typescript: <= 3 s through 2026, <= 25 s after (predicted delta-T)', () => {
    let compared = 0;
    for (let year = 1900; year <= 2100; year++) {
      const table = Solar.fromYmd(year, 6, 15).getLunar().getJieQiTable();
      for (let k = 0; k < 24; k++) {
        const s = table[NAMES[k] ?? ''];
        if (!s) throw new Error(`lunar-typescript has no ${NAMES[k]} in ${year}`);
        const theirs =
          Date.UTC(
            s.getYear(),
            s.getMonth() - 1,
            s.getDay(),
            s.getHour() - 8,
            s.getMinute(),
            s.getSecond(),
          ) / 1000;
        const diff = termSeconds(year, k) - theirs;
        expect(Math.abs(diff), `${year} k=${k}`).toBeLessThanOrEqual(year <= 2026 ? 3 : 25);
        compared++;
      }
    }
    expect(compared).toBe(201 * 24);
  });

  it('agrees with astronomy-engine within a minute (every 4th year, all 24 terms)', () => {
    let compared = 0;
    for (let year = 1900; year <= 2100; year += 4) {
      let t = new Astronomy.AstroTime(new Date(Date.UTC(year - 1, 11, 22)));
      for (let k = 0; k < 24; k++) {
        const found = Astronomy.SearchSunLongitude((285 + 15 * k) % 360, t, 30); // chained <=30-day windows
        if (!found) throw new Error(`astronomy-engine found no term ${year} k=${k}`);
        const diff = termSeconds(year, k) - found.date.getTime() / 1000;
        expect(Math.abs(diff), `${year} k=${k}`).toBeLessThan(60); // observed max 47 s (<= 2026) and 35 s (after)
        t = found;
        compared++;
      }
    }
    expect(compared).toBe(51 * 24);
  });
});
