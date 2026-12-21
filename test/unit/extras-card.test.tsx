// @vitest-environment jsdom
// The extras card (纳音, 空亡, 十二长生, 胎元, 命宫) on the chart page.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { App } from '../../src/ui/app';
import {
  birth,
  DEFAULT_BIRTH,
  modules,
  rules,
  setModuleEnabled,
  setModuleParam,
  updateBirth,
} from '../../src/ui/chartState';
import { lang } from '../../src/ui/state';

describe('the extras card', () => {
  let root: HTMLElement;
  const card = () =>
    [...root.querySelectorAll('section.card')].find((c) => c.querySelector('.extras-table'));
  const names = (row: number) =>
    [...(card()?.querySelectorAll(`tbody tr:nth-child(${row}) td span[lang="zh"]`) ?? [])].map(
      (c) => c.textContent ?? '',
    );
  const cells = (row: number) =>
    [...(card()?.querySelectorAll(`tbody tr:nth-child(${row}) td`) ?? [])].map(
      (c) => c.textContent ?? '',
    );

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    location.hash = '';
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    act(() => render(<App />, root));
  });
  afterEach(() => act(() => render(null, root)));

  it('shows the 纳音 of the default chart with English glosses, in the order of the pillars', () => {
    const nayin = cells(1);
    expect(nayin).toHaveLength(4);
    expect(nayin[0]).toContain('天河水');
    expect(nayin[0]).toContain('Heavenly river water');
    expect(nayin[1]).toContain('平地木');
    expect(nayin[2]).toContain('大驿土');
    expect(nayin[3]).toContain('路旁土');
  });

  it('shows the day master in each branch, each stem in its own branch, and the void branches', () => {
    expect(names(2)).toEqual(['临官', '胎', '长生', '临官']);
    expect(cells(2)[0]).toContain('Office');
    expect(cells(3)).toHaveLength(4);
    expect(cells(4)).toEqual(['寅卯', '辰巳', '寅卯', '戌亥']);
    expect(card()?.textContent).toContain('Void of the day 旬 (日空) 寅卯: no pillar');
  });

  it('shows 胎元 and 命宫 as pillars', () => {
    const text = card()?.querySelector('.extras-palaces')?.textContent ?? '';
    expect(text).toContain('Conception (胎元)');
    expect(text).toContain('庚寅');
    expect(text).toContain('Life palace (命宫)');
    expect(text).toContain('庚子');
  });

  it('says that the life palace needs the hour, and leaves the hour column open, while the hour is unknown', async () => {
    await act(() => updateBirth({ hourKnown: false }));
    expect(cells(1)[3]).toBe('?');
    expect(card()?.querySelector('.extras-palaces')?.textContent).toContain(
      'The life palace needs the birth hour.',
    );
    expect(card()?.querySelector('.extras-palaces')?.textContent).toContain('庚寅'); // needs no hour
  });

  it('is in Chinese without glosses', async () => {
    await act(() => {
      lang.value = 'zh';
    });
    expect(card()?.querySelector('h2')?.textContent).toBe('纳音 · 空亡 · 十二长生');
    expect(card()?.textContent).not.toContain('Heavenly river water');
    expect(cells(1)[0]).toBe('天河水');
    expect(card()?.textContent).toContain('日空 寅卯：无');
  });

  it('follows the earth setting: 己 is born in 卯 when the earth follows water', async () => {
    expect(names(2)[2]).toBe('长生'); // 己 in 酉
    await act(() => setModuleParam('extras', 'earth', 'water'));
    expect(names(2)).toEqual(['绝', '帝旺', '病', '绝']); // 己 in 午, 亥, 酉, 午
  });

  it('is gone when the module is off', async () => {
    expect(card()).toBeDefined();
    await act(() => setModuleEnabled('extras', false));
    expect(card()).toBeUndefined();
    expect(modules.value.enabled).not.toContain('extras');
  });
});
