// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { FuyiValue } from '../../src/engine/modules';
import { Useful } from '../../src/ui/components/Useful';
import { lang } from '../../src/ui/state';

// Earth day master: weak is supported by earth (2) and fire (1); strong is drained by metal, water, wood.
const fuyi = (patch: Partial<FuyiValue>): FuyiValue => ({
  lean: 'weak',
  balanced: false,
  band: [42, 58],
  useful: [2, 1],
  avoid: [3, 4, 0],
  score: 30,
  other: { useful: [3, 4, 0], avoid: [2, 1] },
  ...patch,
});

function show(value: FuyiValue): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  act(() => render(<Useful fuyi={value} tiaohou={null} />, root));
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
  lang.value = 'en';
});

describe('the useful-elements card in the balanced band', () => {
  it('says which side of 50 the score is on and shows the other lists', () => {
    lang.value = 'en';
    const root = show(
      fuyi({ balanced: true, score: 47.3, other: { useful: [3, 4, 0], avoid: [2, 1] } }),
    );
    const text = root.textContent ?? '';
    expect(text).toContain('47.3');
    expect(text).toContain('42 to 58');
    expect(text).toContain('weak side of 50');
    expect(text).toContain('Read as strong instead');
    expect(root.querySelectorAll('.chips')).toHaveLength(4); // the lean's two lists and the other two
  });

  it('names the strong side for a score above 50, in Chinese too', () => {
    lang.value = 'zh';
    const root = show(
      fuyi({
        lean: 'strong',
        balanced: true,
        score: 52,
        useful: [3, 4, 0],
        avoid: [2, 1],
        other: { useful: [2, 1], avoid: [3, 4, 0] },
      }),
    );
    const text = root.textContent ?? '';
    expect(text).toContain('52.0');
    expect(text).toContain('50 的强一侧');
    expect(text).toContain('若按日主弱来取');
  });

  it("prints the user's own band, not the defaults", () => {
    lang.value = 'en';
    const text = show(fuyi({ balanced: true, score: 33.3, band: [30, 61] })).textContent ?? '';
    expect(text).toContain('balanced: 30 to 61');
    expect(text).not.toContain('42 to 58');
    lang.value = 'zh';
    const zh = show(fuyi({ balanced: true, score: 33.3, band: [30, 61] })).textContent ?? '';
    expect(zh).toContain('中和范围 30 至 61');
  });

  it('shows one list outside the band', () => {
    lang.value = 'en';
    const root = show(fuyi({ balanced: false }));
    expect(root.querySelectorAll('.chips')).toHaveLength(2);
    expect(root.textContent).not.toContain('Read as');
  });
});
