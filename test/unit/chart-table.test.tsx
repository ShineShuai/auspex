// @vitest-environment jsdom
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { pillarFromIndex } from '../../src/engine/ganzhi';
import { ChartTable } from '../../src/ui/components/ChartTable';
import { lang } from '../../src/ui/state';

describe('chart table in English', () => {
  it('names the ten god of each visible stem', () => {
    lang.value = 'en';
    const root = document.createElement('div');
    const [year, month, day, hour] = [42, 35, 45, 6].map(pillarFromIndex) as ReturnType<
      typeof pillarFromIndex
    >[];
    const pillars = { year, month, day, hour } as Parameters<typeof ChartTable>[0]['pillars'];
    render(<ChartTable pillars={pillars} hourKnown uncertain={[]} />, root);
    expect(root.querySelector('.pcol > div:nth-child(2)')?.textContent).toBe(
      '正印 Direct Resource',
    );
  });
});
