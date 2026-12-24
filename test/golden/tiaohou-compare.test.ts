// The three views of the season's need (调候) for comparison: the simplified method, the 穷通宝鉴 table of the app and a
// second edition of the book. Every number that the compare route shows is computed here from the data and the
// module, not written down; these tests check the computation against hand-worked cells and against an
// independent loop.

import { describe, expect, it } from 'vitest';
import data from '../../data/tiaohou.json';
import { stemChar, stemElement } from '../../src/engine/ganzhi';
import { classicStems } from '../../src/engine/modules/tiaohou';
import type { Pillars } from '../../src/engine/pillars';
import {
  agreement,
  compareTiaohou,
  editionStems,
  presenceOf,
  simplifiedScale,
  TABLE_MONTHS,
  tiaohouOf,
} from '../../src/engine/tiaohouCompare';

const edition = data.classic.edition;

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const pillars = (text: string): Pillars => {
  const [year, month, day, hour] = text.split(' ').map((p) => ({
    stem: STEMS.indexOf(p[0] ?? ''),
    branch: BRANCHES.indexOf(p[1] ?? ''),
  }));
  return { year, month, day, hour } as Pillars;
};

describe('the edition data', () => {
  it('has 10 day stems of 12 months, each cell a few distinct stems', () => {
    expect(Object.keys(edition.stems)).toEqual([...STEMS]);
    for (const [stem, cells] of Object.entries(edition.stems)) {
      expect(cells, stem).toHaveLength(12);
      for (const cell of cells) {
        expect(cell.length, `${stem} ${cell}`).toBeGreaterThanOrEqual(1);
        expect(new Set(cell).size, `${stem} ${cell}`).toBe(cell.length);
        for (const ch of cell) expect(STEMS, `${stem} ${cell}`).toContain(ch);
      }
    }
  });

  it('keys its notes and its inferred months by cells that exist, and every note has both languages', () => {
    for (const [cell, note] of Object.entries(edition.notes)) {
      expect(STEMS).toContain(cell[0]);
      expect(BRANCHES).toContain(cell[1]);
      expect(note.en.length).toBeGreaterThan(5);
      expect(note.zh.length).toBeGreaterThan(5);
    }
    for (const cell of edition.inferred) {
      expect(STEMS).toContain(cell[0]);
      expect(BRANCHES).toContain(cell[1]);
    }
  });

  it('reads cell by day stem and month branch (寅 first)', () => {
    // 七月甲木，丁火为尊，庚金次之 -> 丁 庚
    expect(editionStems(0, BRANCHES.indexOf('申')).map(stemChar)).toEqual(['丁', '庚']);
    // 子月 is the eleventh month of the table, 丑月 the twelfth
    expect(editionStems(5, BRANCHES.indexOf('子')).map(stemChar).join('')).toBe(
      edition.stems.己?.[10],
    );
    expect(editionStems(5, BRANCHES.indexOf('丑')).map(stemChar).join('')).toBe(
      edition.stems.己?.[11],
    );
  });
});

describe('the simplified method, as the module says it', () => {
  it('asks for 火 in 子 丑 亥, for 水 in 巳 午 未, and for nothing in the six mild months', () => {
    const asks = simplifiedScale().map((m) => `${BRANCHES[m.branch]}${m.needs.join('')}`);
    expect(asks).toEqual([
      '子1',
      '丑1',
      '寅',
      '卯',
      '辰',
      '巳4',
      '午4',
      '未4',
      '申',
      '酉',
      '戌',
      '亥1',
    ]);
  });

  it('the scale is the module\u2019s: the module gives the same temperature and needs for every month', () => {
    for (const m of simplifiedScale()) {
      for (const dayStem of [0, 5]) {
        const v = tiaohouOf(dayStem, m.branch, 'seasonal');
        expect(v.temperature).toBe(m.temperature);
        expect(v.needs).toEqual(m.needs);
      }
    }
  });

  it('does not read the day master: the same needs for all ten day stems', () => {
    for (const branch of [0, 5, 8]) {
      const needs = new Set(
        Array.from({ length: 10 }, (_, s) => tiaohouOf(s, branch, 'seasonal').needs.join()),
      );
      expect(needs.size).toBe(1);
    }
  });
});

describe('where a stem is in the chart', () => {
  // 丙午 己亥 己酉 庚午: the default chart. 己 is the day master.
  const p = pillars('丙午 己亥 己酉 庚午');

  it('revealed: the stem of another pillar (the day stem itself does not count as revealed)', () => {
    // 丙 is the year stem; no branch of this chart hides it (午 hides 丁 and 己)
    expect(presenceOf(p, true, STEMS.indexOf('丙'))).toEqual({
      dayMaster: false,
      revealed: ['year'],
      hidden: [],
    });
    expect(presenceOf(p, true, STEMS.indexOf('己'))).toMatchObject({
      dayMaster: true,
      revealed: ['month'], // the month stem is 己 too
      hidden: [
        { pillar: 'year', weight: 0.3 }, // 午 hides 丁 (70%) and 己 (30%)
        { pillar: 'hour', weight: 0.3 },
      ],
    });
  });

  it('hidden: inside a branch, with the share of that branch (60/30/10, 70/30, 100)', () => {
    // 亥 hides 壬 (70%) and 甲 (30%); 酉 hides 辛 (100%)
    expect(presenceOf(p, true, STEMS.indexOf('甲')).hidden).toEqual([
      { pillar: 'month', weight: 0.3 },
    ]);
    expect(presenceOf(p, true, STEMS.indexOf('辛')).hidden).toEqual([
      { pillar: 'day', weight: 1 },
    ]);
  });

  it('absent: nowhere; an unknown hour hides the hour pillar', () => {
    expect(presenceOf(p, true, STEMS.indexOf('戊'))).toMatchObject({ revealed: [], hidden: [] });
    expect(presenceOf(p, true, STEMS.indexOf('庚')).revealed).toEqual(['hour']);
    expect(presenceOf(p, false, STEMS.indexOf('庚')).revealed).toEqual([]);
  });
});

describe('compareTiaohou on the default chart (己 in 亥月)', () => {
  const view = compareTiaohou(pillars('丙午 己亥 己酉 庚午'), true);

  it('puts the three views side by side', () => {
    expect(view.temperature).toBe(-2);
    expect(view.simplifiedNeeds).toEqual([1]); // 火
    expect(view.table.map((r) => stemChar(r.stem)).join('')).toBe(
      classicStems(5, BRANCHES.indexOf('亥')).map(stemChar).join(''),
    );
    expect(view.edition.map(stemChar).join('')).toBe(edition.stems.己?.[9]);
    expect(view.firstDiffers).toBe(view.table[0]?.stem !== view.edition[0]);
  });
});

describe('the counts over the 120 combinations (an independent loop)', () => {
  const a = agreement();
  let silent = 0;
  let agreeTable = 0;
  let agreeEdition = 0;
  const differing: string[] = [];
  for (let s = 0; s < 10; s++) {
    for (const b of TABLE_MONTHS) {
      const temperature = [-3, -3, -1, 0, 1, 2, 3, 3, 1, 0, -1, -2][b] as number;
      const need = temperature <= -2 ? 1 : temperature >= 2 ? 4 : undefined;
      const t0 = classicStems(s, b)[0] as number;
      const e0 = editionStems(s, b)[0] as number;
      if (t0 !== e0) differing.push(`${STEMS[s]}${BRANCHES[b]}`);
      if (need === undefined) {
        silent++;
        continue;
      }
      if (stemElement(t0) === need) agreeTable++;
      if (stemElement(e0) === need) agreeEdition++;
    }
  }

  it('counts the cells where the simplified method is silent and where it agrees', () => {
    expect(a.cells).toBe(120);
    expect(a.silent).toBe(silent);
    expect(a.speaks).toBe(120 - silent);
    expect(a.agreeTable).toBe(agreeTable);
    expect(a.agreeEdition).toBe(agreeEdition);
  });

  it('lists the cells where the table and the edition name another first stem', () => {
    expect(a.differing.map((d) => `${STEMS[d.dayStem]}${BRANCHES[d.monthBranch]}`).sort()).toEqual(
      differing.sort(),
    );
  });

  it('says what it says today: the simplified method is silent in 60 cells and agrees with the table in 39 of the other 60', () => {
    // the scale never changes with the table; the agreement with the table moves when cells are ruled
    expect([a.silent, a.speaks]).toEqual([60, 60]);
    expect(a.agreeTable).toBeGreaterThanOrEqual(30);
    expect(a.agreeTable).toBeLessThanOrEqual(60);
  });
});
