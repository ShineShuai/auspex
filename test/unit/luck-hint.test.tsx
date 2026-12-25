// @vitest-environment jsdom
// The luck card without a gender asks for one (or for a direction) in the card itself.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import { birth, DEFAULT_BIRTH, modules, setModuleParam } from '../../src/ui/chartState';
import { lang, route } from '../../src/ui/state';

let root: HTMLElement;
const luckCard = () =>
  [...root.querySelectorAll('.chart-area-results > section.card')].find((c) =>
    c.querySelector('h2')?.textContent?.startsWith('Luck pillars'),
  );
const button = (text: string) =>
  [...(luckCard()?.querySelectorAll('button') ?? [])].find((b) => b.textContent === text);

describe('the luck card without a gender', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    route.value = 'chart';
    birth.value = { ...DEFAULT_BIRTH, gender: '' };
    setModuleParam('luck', 'direction', 'auto');
    act(() => render(<App />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    root.remove();
  });

  it('asks for a gender or a direction, in two groups that a screen reader names', () => {
    expect(luckCard()?.textContent).toContain('need a gender or a direction');
    expect(luckCard()?.classList.contains('no-print')).toBe(true); // nothing for paper in it
    const legends = [...(luckCard()?.querySelectorAll('fieldset > legend') ?? [])].map(
      (l) => l.textContent,
    );
    expect(legends).toEqual(['Gender (luck direction)', 'Direction']);
    expect(luckCard()?.querySelector('table, .luck-table')).toBeNull(); // no pillars yet
  });

  it('shows the pillars once a gender is chosen, and the birth form follows', () => {
    act(() => button('Female')?.click());
    expect(birth.value.gender).toBe('f');
    expect(luckCard()?.querySelector('fieldset')).toBeNull(); // the hint is gone: the pillars are there
    expect(luckCard()?.textContent).toContain('age');
  });

  it('shows the pillars for a chosen direction without any gender', () => {
    act(() => button('Reverse')?.click());
    expect(modules.value.params.luck?.direction).toBe('reverse');
    expect(birth.value.gender).toBe('');
    expect(luckCard()?.querySelector('fieldset')).toBeNull();
    expect(luckCard()?.textContent).toContain('age');
  });
});
