// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { TiaohouValue } from '../../src/engine/modules';
import { Useful } from '../../src/ui/components/Useful';
import { lang } from '../../src/ui/state';

// 甲丑: the table names 丁 first (stem 3), the edition 庚 (stem 6) then 丁.
const tiaohou = (patch: Partial<TiaohouValue>): TiaohouValue => ({
  temperature: 0,
  needs: [],
  method: 'qiongtong',
  classic: [3, 6, 2],
  disputed: { cell: '甲丑', edition: [6, 3], note: { en: '', zh: '' } },
  revealed: false,
  ...patch,
});

function show(value: TiaohouValue): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  act(() => render(<Useful fuyi={null} tiaohou={value} />, root));
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
  lang.value = 'en';
});

describe('the useful-elements card for a disputed 穷通宝鉴 cell', () => {
  it('counts the cells checked and explains the dispute in a badge with a tooltip and in words', () => {
    lang.value = 'en';
    const root = show(tiaohou({}));
    const text = root.textContent ?? '';
    expect(text).toContain(
      'agrees in 108 of 120 cells; 3 more were settled by reading a third text; 9 are disputed',
    );
    expect(text).toContain('For 甲丑 the table names 丁 first and the edition names 庚丁');
    expect(text).toContain('asks for no element for this chart');
    expect(text).toContain('乙未'); // the list of disputed cells
    const badge = root.querySelector('.badge.warn[title]');
    expect(badge?.textContent).toBe('disputed');
    expect(badge?.getAttribute('title')).toContain('different first stem');
    expect(root.querySelector('.chips')).toBeNull(); // nothing is asked for
  });

  it('says it in Chinese, and keeps the book condition when there is one', () => {
    lang.value = 'zh';
    const root = show(
      tiaohou({
        classic: [0, 6],
        disputed: {
          cell: '丁亥',
          edition: [6, 0],
          note: { en: 'both named', zh: '端用庚甲；三冬总论：甲木为尊，庚金佐之' },
        },
      }),
    );
    const text = root.textContent ?? '';
    expect(text).toContain('108 格一致');
    expect(text).toContain('9 格有争议');
    expect(text).toContain('丁亥：通行表首选甲，该版本为庚甲');
    expect(text).toContain('甲木为尊');
    expect(text).toContain('不提出任何五行需求');
  });

  it('keeps the count but not the dispute where the sources agree, and does not claim "no element" for the seasonal method', () => {
    lang.value = 'en';
    const agree = show(tiaohou({ disputed: null, needs: [3], classic: [6, 8] }));
    expect(agree.textContent).toContain('agrees in 108 of 120 cells');
    expect(agree.querySelector('.badge.warn[title]')).toBeNull();
    expect(agree.querySelector('.chips')).not.toBeNull(); // 庚: the first stem counts
    document.body.innerHTML = '';
    const seasonal = show(tiaohou({ method: 'seasonal' }));
    expect(seasonal.textContent).toContain('disputed');
    expect(seasonal.textContent).not.toContain('asks for no element for this chart');
  });
});
