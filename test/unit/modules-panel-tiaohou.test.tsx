// @vitest-environment jsdom
// The 调候 method in the modules panel: what each option does, said in one line, and the chart-aware box.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { modules, resolvedSelection } from '../../src/ui/chartState';
import { ModulesPanel } from '../../src/ui/components/ModulesPanel';
import { lang } from '../../src/ui/state';

describe('the 调候 settings in the modules panel', () => {
  let root: HTMLElement;
  const param = (label: string) =>
    [...root.querySelectorAll('label.param')].find((l) => l.textContent?.includes(label));
  const hint = () => root.querySelector('.param-hint')?.textContent;
  const methodSelect = () => param('调候 method')?.querySelector('select') as HTMLSelectElement;
  const awareBox = () =>
    param('Skip a stem the chart already shows')?.querySelector('input') as HTMLInputElement;
  const choose = (value: string) =>
    act(() => {
      const el = methodSelect();
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    modules.value = DEFAULT_SELECTION;
    act(() => render(<ModulesPanel />, root));
  });
  afterEach(() => act(() => render(null, root)));

  it('starts on the table, says what it does, and lets the chart-aware box be ticked', () => {
    expect(methodSelect().value).toBe('qiongtong');
    expect(hint()).toContain('first stem of the 穷通宝鉴 table');
    expect(awareBox().checked).toBe(false);
    expect(awareBox().disabled).toBe(false);
  });

  it('names the simple rule by what it reads, with the months in the hint, and locks the box', () => {
    choose('seasonal');
    expect(methodSelect().selectedOptions[0]?.textContent).toBe('Month temperature (寒暖)');
    expect(hint()).toBe('Temperature of the month: 火 in 亥 子 丑, 水 in 巳 午 未, nothing else.');
    expect(awareBox().disabled).toBe(true);
  });

  it('is in Chinese too', () => {
    lang.value = 'zh';
    act(() => render(<ModulesPanel />, root));
    const labels = [...root.querySelectorAll('.module select option')].map((o) => o.textContent);
    expect(labels).toContain('寒暖（按月令）');
    expect(labels).toContain('《穷通宝鉴》表');
    expect(hint()).toContain('首选天干');
  });

  it('is written into a share link in full, so that an old link keeps its method', () => {
    expect(resolvedSelection(modules.value).params.tiaohou).toEqual({
      method: 'qiongtong',
      chartAware: false,
    });
  });
});
