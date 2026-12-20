// @vitest-environment jsdom
import { render } from 'preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { compareMode } from '../../src/ui/components/CompareFamilyState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

// The seasonal regulation (调候) in three views. The default chart: 2026-12-01 12:00 Beijing, 丙午 己亥 己酉 庚午:
// the day master is 己 (earth), the month 亥 (temperature -2 on the simplified scale). Owner: Dev A.
describe('seasonal regulation view', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    compareMode.value = 'tiaohou';
  });

  const text = () => root.textContent ?? '';
  const rowsOf = (selector: string): string[][] =>
    [...root.querySelectorAll(`${selector} tr`)].map((r) =>
      [...r.querySelectorAll('th, td')].map((c) => c.textContent ?? ''),
    );

  it('is the sixth tab and shows its title', () => {
    render(<ComparePage />, root);
    const tabs = [...root.querySelectorAll('.tabs button')];
    expect(tabs).toHaveLength(6);
    expect(tabs[5]?.textContent).toBe('Seasonal regulation (调候)');
    expect(tabs[5]?.getAttribute('aria-pressed')).toBe('true');
    expect(text()).toContain('three views of one chart');
  });

  it('shows the simplified scale with the month of the chart marked, and what it asks for', () => {
    render(<ComparePage />, root);
    const [months, temps, asks] = rowsOf('.tiaohou-scale');
    expect(months).toEqual(['Month', ...'子丑寅卯辰巳午未申酉戌亥']);
    expect(temps).toEqual([
      'Temp.',
      ...['-3', '-3', '-1', '0', '+1', '+2', '+3', '+3', '+1', '0', '-1', '-2'],
    ]);
    expect(asks).toEqual([
      'Asks for',
      '火',
      '火',
      '·',
      '·',
      '·',
      '水',
      '水',
      '水',
      '·',
      '·',
      '·',
      '火',
    ]);
    const marked = [...root.querySelectorAll('.tiaohou-scale td.cell-on')].map(
      (c) => c.textContent,
    );
    expect(marked).toEqual(['亥', '-2', '火']); // one column: month, temperature, need
    expect(text()).toContain('亥 is -2, so the simplified method asks for Fire');
  });

  it('shows the stems of the table in order, with where each is in the chart', () => {
    render(<ComparePage />, root);
    const rows = rowsOf('.tiaohou table:not(.tiaohou-scale)').filter((r) =>
      /^[123]$/.test(r[0] ?? ''),
    );
    expect(rows).toEqual([
      ['1', '丙 (Fire)', 'revealed in the year pillar'],
      ['2', '甲 (Wood)', 'hidden in 亥 of the month pillar (30%)'],
      ['3', '戊 (Earth)', 'not in the chart'],
    ]);
  });

  it('compares with the edition and with the counts of all 120 cells', () => {
    render(<ComparePage />, root);
    expect(text()).toContain('Its stems for this day master and month: 丙 (Fire), 甲 (Wood).');
    expect(text()).toContain('The first stem agrees with the table.');
    expect(text()).toMatch(/asks for something in 60 and for nothing in 60/);
    expect(text()).toMatch(/in \d+ of 60 cases and the first stem of the edition in \d+ of 60/);
  });

  /** The first date from `from` on whose day pillar has the stem and whose month has the branch. */
  const dateWith = (from: string, dayStem: number, monthBranch: number): string => {
    const d = new Date(`${from}T00:00:00Z`);
    for (let n = 0; n < 400; n++, d.setUTCDate(d.getUTCDate() + 1)) {
      const date = d.toISOString().slice(0, 10);
      const a = analyze({ ...DEFAULT_BIRTH, date }, DEFAULT_RULES);
      if (
        a.status === 'ok' &&
        a.result.pillars.day.stem === dayStem &&
        a.result.pillars.month.branch === monthBranch
      ) {
        return date;
      }
    }
    throw new Error('no such date');
  };

  it('says where the table and the edition differ: 丁 in 亥月 (table 甲, edition 庚)', () => {
    birth.value = { ...DEFAULT_BIRTH, date: dateWith('2026-11-08', 3, 11) };
    render(<ComparePage />, root);
    expect(text()).toContain('Birth month 亥, day master 丁 (Fire)');
    expect(text()).toContain(
      'The first stem differs: the table says 甲 (Wood), the edition 庚 (Metal).',
    );
    expect(text()).toMatch(/one of the 3 cells of 120/);
    expect(root.querySelector('.tiaohou .diff-note')).not.toBeNull();
    expect(root.querySelector('.tiaohou td.diff')?.textContent).toBe('庚 (Metal)');
  });

  it('agrees where a third text settled the cell: 甲 in 申月 (丁 first in both)', () => {
    birth.value = { ...DEFAULT_BIRTH, date: dateWith('2026-08-08', 0, 8) };
    render(<ComparePage />, root);
    expect(text()).toContain('Birth month 申, day master 甲 (Wood)');
    expect(text()).toContain('The first stem agrees with the table.');
    expect(root.querySelector('.tiaohou td.diff')).toBeNull();
  });

  it('prints the edition\u2019s note where the book says it depends (甲 in 戌月: 独爱丁火)', () => {
    birth.value = { ...DEFAULT_BIRTH, date: dateWith('2026-10-08', 0, 10) };
    render(<ComparePage />, root);
    expect(text()).toContain('Birth month 戌, day master 甲 (Wood)');
    expect(text()).toContain('The edition says it depends: 独爱丁火');
  });

  it('says when the edition has no paragraph of its own for the month (丁 in 酉月)', () => {
    birth.value = { ...DEFAULT_BIRTH, date: dateWith('2026-09-08', 3, 9) };
    render(<ComparePage />, root);
    expect(text()).toContain('Birth month 酉, day master 丁 (Fire)');
    expect(text()).toContain('no paragraph of its own for this month');
  });

  it('asks for a valid birth when there is none', async () => {
    birth.value = { ...DEFAULT_BIRTH, date: '' };
    render(<ComparePage />, root);
    expect(text()).toContain('three views of one chart');
    expect(root.querySelector('.tiaohou-scale')).toBeNull();
  });

  it('is complete in Chinese', async () => {
    lang.value = 'zh';
    render(<ComparePage />, root);
    expect([...root.querySelectorAll('.tabs button')][5]?.textContent).toBe('调候');
    expect(text()).toContain('调候：同一命盘的三种看法');
    expect(text()).toContain('出生月令亥，日主己 (土)');
    expect(text()).toContain('简化法所取：火');
    expect(text()).toContain('透于年柱');
    expect(text()).toContain('藏于月柱亥（30%）');
    expect(text()).toContain('命盘中没有');
    expect(text()).not.toMatch(/\{[a-z]+\}/); // no placeholder left
  });
});
