// @vitest-environment jsdom
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { rankUseful } from '../../src/engine/usefulRank';
import { Useful } from '../../src/ui/components/Useful';
import { lang } from '../../src/ui/state';

describe('order of use on the 用神 card', () => {
  it('reads as one sentence, marking what is absent and stressing the first present', () => {
    lang.value = 'en';
    const root = document.createElement('div');
    const fuyi = { useful: [4, 0], avoid: [1, 2, 3], lean: 'weak', balanced: false } as const;
    const rank = rankUseful(0, 'weak', [2, 3, 0, 0, 0]);
    render(<Useful fuyi={fuyi as never} tiaohou={null} rank={rank} />, root);
    expect(root.textContent).toContain(
      'In order of use: 印 Resource (Water, not in the chart) → 比劫 Peers (Wood). 食伤 Output',
    );
    expect(root.querySelector('strong')?.textContent).toBe('比劫 Peers (Wood)');
  });
});
