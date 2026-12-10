// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { altRules } from '../../src/ui/components/CompareRules';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

// The compare view: one birth, two sets of time rules. Owner: Dev A.
describe('compare view', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    altRules.value = { solar: 'civil', rollover: '00' };
  });

  // 2024-06-15 23:45 at 112°E: true solar time 23:13, so the late-子 hour belongs to the next day
  // under a 23:00 rollover and to the same day under a midnight rollover (庚戌 vs 辛亥).
  const lateZi = {
    ...DEFAULT_BIRTH,
    date: '2024-06-15',
    time: '23:45',
    lon: 112,
    placeId: 'custom',
  };
  const row = (label: string): HTMLTableRowElement => {
    const r = [...root.querySelectorAll('tbody tr')].find(
      (tr) => tr.querySelector('th')?.textContent === label,
    );
    if (!(r instanceof HTMLTableRowElement)) throw new Error(`no row ${label}`);
    return r;
  };

  it('asks for a valid birth first', () => {
    birth.value = { ...DEFAULT_BIRTH, date: '2024-02-30' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Enter a valid birth on the Chart page first.');
    expect(root.querySelector('table')).toBeNull();
  });

  it('a mid-day birth gives the same pillars under both sets of rules', () => {
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Both sets of rules give the same four pillars.');
    expect(root.querySelectorAll('td.diff').length).toBeLessThanOrEqual(1); // at most a luck or strength wording
  });

  it('a late-子 birth differs in the day pillar only, and only that cell is marked', () => {
    birth.value = lateZi;
    altRules.value = { solar: 'true', rollover: '00' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('The pillars differ: Day 辛亥 → 庚戌.');
    expect(row('Day').querySelectorAll('td')[1]?.className).toContain('diff');
    for (const label of ['Year', 'Month', 'Hour']) {
      expect(row(label).querySelectorAll('td')[1]?.className, label).not.toContain('diff');
    }
    expect(row('Year').textContent).toContain('甲辰');
    expect(row('Hour').textContent).toContain('戊子');
  });

  it('changing the alternative rules updates the result', async () => {
    birth.value = lateZi;
    altRules.value = { solar: 'true', rollover: '00' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('The pillars differ');
    const rollover = [...root.querySelectorAll('.compare-rules select')][1];
    if (!(rollover instanceof HTMLSelectElement)) throw new Error('no rollover select');
    await act(() => {
      rollover.value = '23';
      rollover.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(root.textContent).toContain('Both sets of rules give the same four pillars.');
  });

  it('shows strength, useful elements and luck for both profiles; unknown hour is marked', async () => {
    birth.value = { ...lateZi, gender: 'm', hourKnown: false };
    altRules.value = { solar: 'true', rollover: '00' };
    render(<ComparePage />, root);
    expect(row('Hour').textContent).toContain('hour unknown');
    expect(row('Day-master strength').querySelectorAll('td')).toHaveLength(2);
    expect(row('Useful elements (扶抑)').textContent).toMatch(/Wood|Fire|Earth|Metal|Water/);
    expect(row('Luck cycles').textContent).toMatch(/forward|reverse/);
  });

  it('luck column asks for a gender or direction when neither is set', () => {
    birth.value = lateZi;
    render(<ComparePage />, root);
    expect(row('Luck cycles').textContent).toContain('needs a gender or a direction');
  });

  it('Chinese interface', () => {
    lang.value = 'zh';
    birth.value = lateZi;
    altRules.value = { solar: 'true', rollover: '00' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('对比两套时间规则');
    expect(root.textContent).toContain('四柱不同：日 辛亥 → 庚戌。');
  });
});
