// 穷通宝鉴: the 12 cells where an edition names another first stem than the table (decision B-D10: disputed).
import { describe, expect, it } from 'vitest';
import data from '../../data/tiaohou.json';
import { stemChar } from '../../src/engine/ganzhi';
import {
  CLASSIC_CELLS,
  classicCellName,
  classicDispute,
  classicStems,
  disputedCells,
  editionStems,
  type TiaohouValue,
  tiaohouModule,
} from '../../src/engine/modules/tiaohou';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const run = (dayStem: number, branch: number, method: 'seasonal' | 'qiongtong') =>
  tiaohouModule.run({ pillars: { day: { stem: dayStem }, month: { branch } } } as never, {
    method,
  })?.value as TiaohouValue;
const cells = (): string[] =>
  disputedCells().map((c) => classicCellName(c.dayStem, c.monthBranch));

describe('the edition beside the 穷通宝鉴 table', () => {
  it('has a cell for every day stem and month, like the table', () => {
    const { stems } = data.classic.edition;
    expect(Object.keys(stems).join('')).toBe(STEMS);
    for (const row of Object.values(stems)) expect(row).toHaveLength(12);
    expect(CLASSIC_CELLS).toBe(120);
    for (const [stem, row] of Object.entries(data.classic.stems)) {
      for (const [i, c] of row.entries()) {
        expect(
          (data.classic.edition.stems as Record<string, string[]>)[stem]?.[i],
          `${stem}${i}`,
        ).toBeTruthy();
        expect(c.length).toBeGreaterThan(0);
      }
    }
  });

  it('disagrees on the first stem in exactly these 12 cells and agrees in 108', () => {
    expect(new Set(cells())).toEqual(
      new Set([
        '甲申',
        '甲戌',
        '甲丑',
        '乙未',
        '丁寅',
        '丁亥',
        '己申',
        '己酉',
        '己戌',
        '庚寅',
        '辛午',
        '辛子',
      ]),
    );
    expect(cells()).toHaveLength(12);
    expect(CLASSIC_CELLS - disputedCells().length).toBe(108);
  });

  it('reports a cell as disputed exactly when the first stems differ', () => {
    let differing = 0;
    for (let dayStem = 0; dayStem < 10; dayStem++) {
      for (let branch = 0; branch < 12; branch++) {
        const table = classicStems(dayStem, branch);
        const edition = editionStems(dayStem, branch);
        const dispute = classicDispute(dayStem, branch);
        expect(dispute === null, `${stemChar(dayStem)}${BRANCHES[branch]}`).toBe(
          table[0] === edition[0],
        );
        if (dispute) differing++;
      }
    }
    expect(differing).toBe(12);
  });

  it('asks for no element in a disputed cell with the table method, and keeps the table listed', () => {
    const v = run(0, 8, 'qiongtong'); // 甲申: the table names 庚, the edition 丁
    expect(v.needs).toEqual([]);
    expect(v.classic.map(stemChar).join('')).toBe('庚丁壬');
    expect(v.disputed).toMatchObject({ cell: '甲申', edition: [3, 6] });
  });

  it('is unchanged where the sources agree, and for the seasonal method', () => {
    expect(run(0, 4, 'qiongtong').needs).toEqual([3]); // 甲辰
    expect(run(0, 4, 'qiongtong').disputed).toBeNull();
    // the seasonal rule never looks at the edition, but the value still says that the cell is disputed
    expect(run(0, 8, 'seasonal').needs).toEqual([]);
    expect(run(0, 8, 'seasonal').disputed).not.toBeNull();
  });

  it('names the book condition where the edition has one (甲戌 and five more)', () => {
    expect(run(0, 10, 'qiongtong').disputed?.note).toContain('端用庚金');
    expect(run(0, 8, 'qiongtong').disputed?.note).toBe(''); // 甲申: the main sentence only
  });
});
