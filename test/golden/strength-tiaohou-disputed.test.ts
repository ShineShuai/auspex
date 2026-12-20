// 穷通宝鉴: the 3 cells where the book itself names both orders (decision B-D10: disputed); 9 more were
// settled by reading the full text and now agree with the edition.
import { describe, expect, it } from 'vitest';
import data from '../../data/tiaohou.json';
import edition from '../../src/data/tiaohouEdition.json';
import { stemChar } from '../../src/engine/ganzhi';
import {
  CLASSIC_CELLS,
  classicCellName,
  classicDispute,
  classicStems,
  disputedCells,
  editionStems,
  ruledCells,
  type TiaohouValue,
  tiaohouModule,
} from '../../src/engine/modules/tiaohou';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const run = (dayStem: number, branch: number, method: 'seasonal' | 'qiongtong') =>
  tiaohouModule.run(
    {
      pillars: {
        year: { stem: 9, branch: 0 },
        month: { stem: 9, branch },
        day: { stem: dayStem, branch: 0 },
        hour: { stem: 9, branch: 0 },
      },
      hourKnown: true,
    } as never,
    { method, chartAware: false },
  )?.value as TiaohouValue;
const cells = (): string[] =>
  disputedCells().map((c) => classicCellName(c.dayStem, c.monthBranch));

describe('the edition beside the 穷通宝鉴 table', () => {
  it('has a cell for every day stem and month, like the table', () => {
    const { stems } = edition;
    expect(Object.keys(stems).join('')).toBe(STEMS);
    for (const row of Object.values(stems)) expect(row).toHaveLength(12);
    expect(CLASSIC_CELLS).toBe(120);
    for (const [stem, row] of Object.entries(data.classic.stems)) {
      for (const [i, c] of row.entries()) {
        expect((edition.stems as Record<string, string[]>)[stem]?.[i], `${stem}${i}`).toBeTruthy();
        expect(c.length).toBeGreaterThan(0);
      }
    }
  });

  it('disagrees on the first stem in exactly these 3 cells and agrees in 117', () => {
    expect(new Set(cells())).toEqual(new Set(['丁亥', '辛午', '辛子']));
    expect(cells()).toHaveLength(3);
    expect(CLASSIC_CELLS - disputedCells().length).toBe(117);
  });

  it("has settled 9 cells by the full text: the table now has the edition's first stem", () => {
    expect(ruledCells()).toEqual([
      '甲申',
      '甲戌',
      '庚寅',
      '甲丑',
      '乙未',
      '丁寅',
      '己申',
      '己酉',
      '己戌',
    ]);
    const ruled = data.classic.meta.ruled as Record<string, { was: string; now: string }>;
    for (const name of ruledCells()) {
      const day = STEMS.indexOf(name[0] ?? '');
      const branch = BRANCHES.indexOf(name[1] ?? '');
      const table = classicStems(day, branch);
      expect(table.map(stemChar).join(''), name).toBe(ruled[name]?.now);
      expect(ruled[name]?.was[0], name).not.toBe(ruled[name]?.now[0]);
      expect(table[0], name).toBe(editionStems(day, branch)[0]);
      expect(classicDispute(day, branch), name).toBeNull();
    }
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
    expect(differing).toBe(3);
  });

  it('asks for no element in a disputed cell with the table method, and keeps the table listed', () => {
    const v = run(3, 11, 'qiongtong'); // 丁亥: the table names 甲 first, the edition 庚
    expect(v.needs).toEqual([]);
    expect(v.classic.map(stemChar).join('')).toBe('甲庚');
    expect(v.disputed).toMatchObject({ cell: '丁亥', edition: [6, 0] });
  });

  it('is unchanged where the sources agree, and for the seasonal method', () => {
    expect(run(0, 4, 'qiongtong').needs).toEqual([3]); // 甲辰
    expect(run(0, 4, 'qiongtong').disputed).toBeNull();
    // the seasonal rule never looks at the edition, but the value still says that the cell is disputed
    expect(run(3, 11, 'seasonal').needs).toEqual([1]); // 亥 is cold: fire
    expect(run(3, 11, 'seasonal').disputed).not.toBeNull();
  });

  it('names the book condition where the edition has one (丁亥, 辛午, 辛子), in both languages', () => {
    const note = run(3, 11, 'qiongtong').disputed?.note; // 丁亥
    expect(note?.zh).toContain('甲木为尊');
    expect(note?.en).toContain('甲木为尊');
    expect(run(7, 6, 'qiongtong').disputed?.note.zh).toContain('己壬兼用'); // 辛午
    expect(run(7, 0, 'qiongtong').disputed?.note.zh).toContain('壬丙两透'); // 辛子
  });
});
