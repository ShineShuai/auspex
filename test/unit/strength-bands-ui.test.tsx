// @vitest-environment jsdom
// The user sets the score ranges of the day-master strength in the modules panel; the card shows them.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { bandName } from '../../src/i18n/glossary';
import { App } from '../../src/ui/app';
import {
  birth,
  DEFAULT_BIRTH,
  modules,
  pick,
  resolvedSelection,
  rules,
  shareMode,
} from '../../src/ui/chartState';
import { lang } from '../../src/ui/state';

const legendOf = (root: HTMLElement) => root.querySelector('.strength-legend')?.textContent;
const expected = (l: 'en' | 'zh', edges: number[]) =>
  [
    `${bandName(l, 0)} ≤${edges[0]}`,
    `${bandName(l, 1)} ≤${edges[1]}`,
    `${bandName(l, 2)} ≤${edges[2]}`,
    `${bandName(l, 3)} ≤${edges[3]}`,
    `${bandName(l, 4)} >${edges[3]}`,
  ].join(' · ');

describe('the strength bands in the modules panel', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    pick.value = undefined;
    shareMode.value = 'rules';
    location.hash = '';
  });

  // Unmounting stops the share-link effect; a promise that settles after the test would read `location`
  // when jsdom is already gone (an unhandled error in a slow full run).
  afterEach(() => {
    act(() => render(null, root));
  });

  const slider = (label: string): HTMLInputElement => {
    const el = [...root.querySelectorAll('label.param')]
      .find((l) => l.textContent?.includes(label))
      ?.querySelector('input[type=range]');
    if (!el) throw new Error(`no slider ${label}`);
    return el as HTMLInputElement;
  };
  const move = (label: string, value: number) =>
    act(() => {
      const el = slider(label);
      el.value = String(value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const resetButton = () => root.querySelector('.module button.param-reset') as HTMLElement | null;

  it('has a slider for every edge and the window, with the ranges of the engine, at the defaults', () => {
    render(<App />, root);
    const ranges = {
      'Very weak up to score': [5, 35, 25],
      'Weak up to score': [36, 50, 42],
      'Strong above score': [50, 64, 58],
      'Very strong above score': [65, 95, 75],
      'Borderline window': [0, 10, 3],
    } as const;
    for (const [label, [min, max, value]] of Object.entries(ranges)) {
      const s = slider(label);
      expect([Number(s.min), Number(s.max), Number(s.value)], label).toEqual([min, max, value]);
    }
    expect(legendOf(root)).toBe(expected('en', [25, 42, 58, 75]));
    expect(resetButton()).toBeNull(); // nothing to reset
  });

  it('moving an edge moves the legend, the gauge and the saved selection; the reset button restores it', () => {
    render(<App />, root);
    move('Weak up to score', 46);
    expect(legendOf(root)).toBe(expected('en', [25, 46, 58, 75]));
    const widths = [...root.querySelectorAll('.gauge i')].map(
      (i) => (i as HTMLElement).style.width,
    );
    expect(widths).toEqual(['25%', '21%', '12%', '17%', '25%']);
    expect(resolvedSelection(modules.value).params.strength).toEqual({
      veryWeakBelow: 25,
      weakBelow: 46,
      strongAbove: 58,
      veryStrongAbove: 75,
      borderline: 3,
    });
    expect(resetButton()).not.toBeNull();
    act(() => resetButton()?.click());
    expect(legendOf(root)).toBe(expected('en', [25, 42, 58, 75]));
    expect(resetButton()).toBeNull();
  });

  it('the borderline window is the one the user set', () => {
    render(<App />, root);
    move('Borderline window', 7);
    expect(root.querySelector('.card .badge.warn')?.textContent ?? '').not.toContain('3 points');
    expect(modules.value.params.strength?.borderline).toBe(7);
  });

  it('is complete in Chinese', () => {
    lang.value = 'zh';
    render(<App />, root);
    for (const label of [
      '极弱：得分不超过',
      '偏弱：得分不超过',
      '偏强：得分高于',
      '极强：得分高于',
      '临界范围',
    ]) {
      expect(
        [...root.querySelectorAll('label.param')].some((l) => l.textContent?.includes(label)),
        label,
      ).toBe(true);
    }
    expect(legendOf(root)).toBe(expected('zh', [25, 42, 58, 75]));
  });
});
