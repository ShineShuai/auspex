// @vitest-environment jsdom

import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, afterEach as reset } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { pillarName } from '../../src/engine/ganzhi';
import { DEFAULT_SELECTION, normalizeSelection } from '../../src/engine/modules';
import { DEFAULT_PROFILE, DEFAULT_RULES, profileId } from '../../src/engine/profile';
import { decodeShared, encodeShared } from '../../src/engine/share';
import { App } from '../../src/ui/app';
import {
  birth,
  DEFAULT_BIRTH,
  modules,
  pick,
  rules,
  shareMode,
  updateBirth,
  updateRules,
} from '../../src/ui/chartState';
import { loadFromHash } from '../../src/ui/share';
import * as ui from '../../src/ui/state';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

/** Poll until `cond` holds (async share-link encoding has no fixed latency). */
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}

describe('App', () => {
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

  it('shows the four pillars of the default input', () => {
    const a = analyze(DEFAULT_BIRTH, DEFAULT_RULES);
    if (a.status !== 'ok') throw new Error(a.status);
    render(<App />, root);
    const text = root.textContent ?? '';
    expect(text).toContain('Four Pillars');
    for (const p of Object.values(a.result.pillars)) {
      expect(root.querySelector('.pillars')?.textContent).toContain(pillarName(p).charAt(0));
    }
    expect(root.querySelectorAll('.receipt li')).toHaveLength(10); // 4 chart steps + 6 modules (luck needs a gender)
  });

  it('switches language', async () => {
    ui.route.value = 'settings';
    ui.settingsTab.value = 'appearance';
    location.hash = '#/settings/appearance';
    render(<App />, root);
    const button = [...root.querySelectorAll('main button')].find((b) => b.textContent === '中文');
    expect(button?.textContent).toBe('中文');
    await act(() => {
      if (button instanceof HTMLElement) button.click();
    });
    await act(() => {
      ui.route.value = 'chart';
    });
    expect(root.textContent).toContain('四柱');
    expect(root.textContent).toContain('计算回执');
  });

  it('asks about a DST gap, then shows the chart after a pick', async () => {
    render(<App />, root);
    await act(() => updateBirth({ date: '1986-05-04', time: '02:30' }));
    expect(root.textContent).toContain('did not exist');
    expect(root.querySelector('.pillars')).toBeNull();
    const radios = root.querySelectorAll('input[name="pick"]');
    expect(radios).toHaveLength(2);
    await act(() => {
      const first = radios[0];
      if (first instanceof HTMLElement) first.click();
    });
    expect(root.querySelector('.pillars')).not.toBeNull();
  });

  it('shows validation errors instead of a chart', async () => {
    render(<App />, root);
    await act(() => updateBirth({ date: '2024-02-30' }));
    expect(root.textContent).toContain('valid date');
    expect(root.querySelector('.pillars')).toBeNull();
  });

  it('rule changes update the profile ID', async () => {
    render(<App />, root);
    const before = profileId(DEFAULT_PROFILE);
    expect(root.textContent).toContain(before);
    await act(() => updateRules({ solar: 'civil' }));
    expect(root.textContent).toContain(
      profileId({ ...DEFAULT_PROFILE, rules: { ...DEFAULT_RULES, solar: 'civil' } }),
    );
    expect(root.textContent).not.toContain(before);
  });

  it('shows elements, strength and useful elements for the default modules', () => {
    render(<App />, root);
    const text = root.textContent ?? '';
    expect(text).toContain('Five elements');
    expect(text).toContain('Day-master strength');
    expect(text).toContain('Useful elements');
    expect(root.querySelectorAll('.receipt li').length).toBeGreaterThan(4);
  });

  it('disabling a module hides its result; its dependents keep it enabled automatically', async () => {
    render(<App />, root);
    const box = (label: string) =>
      [...root.querySelectorAll('.module label')]
        .find((l) => l.textContent?.includes(label))
        ?.querySelector('input');
    await act(() => {
      box('Support / restrain')?.click();
      box('Seasonal need')?.click();
    });
    expect(root.textContent).not.toContain('Useful elements');
    await act(() => {
      box('Day-master strength')?.click();
    });
    // strength is still wanted by nothing, so it disappears; tally stays (the user enabled it)
    expect(root.textContent).not.toContain('Score ');
    expect(root.textContent).toContain('Five elements');
    // enabling 扶抑 again pulls strength back in and locks its checkbox
    await act(() => {
      box('Support / restrain')?.click();
    });
    expect(root.textContent).toContain('Score ');
    expect(box('Day-master strength')?.disabled).toBe(true);
    expect(root.textContent).toContain('Required by');
  });

  it('module parameters change the numbers and the profile ID', async () => {
    render(<App />, root);
    const before = root.querySelector('.barrow')?.textContent;
    const id = profileId({ rules: DEFAULT_RULES, modules: modules.value });
    await act(() => {
      modules.value = { ...DEFAULT_SELECTION, params: { tally: { hidden: false, monthK: 2 } } };
    });
    expect(root.querySelector('.barrow')?.textContent).not.toBe(before);
    expect(root.textContent).not.toContain(id);
  });

  it('hides module controls when a module is off', async () => {
    render(<App />, root);
    expect(root.textContent).toContain('Include hidden stems');
    await act(() => {
      modules.value = { enabled: ['fuyi'], params: {} };
    });
    expect(root.textContent).toContain('Include hidden stems'); // tally is required by 扶抑
    await act(() => {
      modules.value = { enabled: [], params: {} };
    });
    expect(root.textContent).not.toContain('Include hidden stems');
  });

  it('luck pillars need a gender; choosing one lists eight periods, forward for a yang-year man', async () => {
    render(<App />, root);
    expect(root.textContent).toContain('need a gender');
    expect(root.querySelector('.luck')).toBeNull();
    await act(() => updateBirth({ gender: 'm' }));
    expect(root.textContent).not.toContain('need a gender');
    const periods = root.querySelectorAll('.luck > li');
    expect(periods).toHaveLength(8);
    // The default birth is in a yang year: a man runs forward, a woman reverse. The expected first
    // pillars come from lunar-typescript, so they follow the default birth if it ever changes.
    const first = (sex: 0 | 1) => {
      const [y = 0, m = 0, d = 0] = DEFAULT_BIRTH.date.split('-').map(Number);
      const eight = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getEightChar();
      return eight.getYun(sex, 2).getDaYun(10)[1]?.getGanZhi() ?? '';
    };
    expect(periods[0]?.textContent).toMatch(new RegExp(`^${first(1)}`));
    await act(() => updateBirth({ gender: 'f' }));
    expect(root.querySelectorAll('.luck > li')[0]?.textContent).toMatch(
      new RegExp(`^${first(0)}`),
    );
  });

  it('a chosen luck direction works without a gender, and unchecking luck removes the card', async () => {
    render(<App />, root);
    await act(() => {
      modules.value = { ...DEFAULT_SELECTION, params: { luck: { direction: 'forward' } } };
    });
    expect(root.querySelectorAll('.luck > li')).toHaveLength(8);
    await act(() => {
      modules.value = { ...DEFAULT_SELECTION, enabled: ['tally', 'strength', 'fuyi'] };
    });
    expect(root.querySelector('.luck')).toBeNull();
    expect(root.textContent).not.toContain('need a gender');
  });

  it('keeps a gap/overlap choice when only the gender changes', async () => {
    render(<App />, root);
    await act(() => updateBirth({ date: '1986-05-04', time: '02:30' }));
    await act(() => {
      pick.value = 0;
    });
    await act(() => updateBirth({ gender: 'm' }));
    expect(pick.value).toBe(0);
    await act(() => updateBirth({ time: '02:40' }));
    expect(pick.value).toBeUndefined();
  });

  it('lists the relations among the pillars (午午 self-punishment in the default chart)', () => {
    render(<App />, root);
    expect(root.textContent).toContain('Relations');
    expect(root.textContent).toContain('Self-punishment');
  });

  it('shows how much the conventions matter for the strength verdict', () => {
    render(<App />, root);
    expect(root.querySelector('.spread')?.textContent).toContain(
      'How much do the conventions matter?',
    );
    expect(root.querySelector('.spread')?.textContent).toContain('12 settings');
  });

  it('with an unknown hour, strength is summarized across the possible hours', async () => {
    render(<App />, root);
    expect(root.textContent).not.toContain('possible hours');
    await act(() => updateBirth({ hourKnown: false }));
    expect(root.textContent).toContain('possible hours');
  });

  it('the default share link carries rules only; the birth option adds the birth data', async () => {
    ui.route.value = 'settings';
    ui.settingsTab.value = 'share';
    location.hash = '#/settings/share';
    render(<App />, root);
    const linkValue = (): string => {
      const input = root.querySelector('input.link');
      return input instanceof HTMLInputElement ? input.value : '';
    };
    const token = (): string => new URLSearchParams(linkValue().split('?')[1]).get('s') ?? '';
    await waitUntil(() => token() !== '');
    const rulesOnly = await decodeShared(token());
    // The link spells out every parameter (a later change of a default must not change an old link),
    // so compare the meaning: the same active modules and the same non-default parameters.
    expect(rulesOnly?.rules).toEqual(DEFAULT_RULES);
    expect(rulesOnly?.modules && normalizeSelection(rulesOnly.modules)).toEqual(
      normalizeSelection(DEFAULT_SELECTION),
    );
    await act(() => {
      shareMode.value = 'birth';
    });
    const rulesToken = token();
    await waitUntil(() => token() !== '' && token() !== rulesToken);
    const withBirth = await decodeShared(token());
    expect(withBirth?.birth?.date).toBe(DEFAULT_BIRTH.date);
    expect(withBirth?.birth?.tz).toBe(DEFAULT_BIRTH.tz);
  });
});

describe('loadFromHash', () => {
  beforeEach(() => {
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
  });

  it('applies rules, and birth only when present', async () => {
    const token = await encodeShared({ v: 1, rules: { solar: 'mean', rollover: '00' } });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(rules.value).toEqual({ solar: 'mean', rollover: '00' });
    expect(birth.value).toEqual(DEFAULT_BIRTH);

    const full = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      birth: {
        date: '2001-02-03',
        time: '04:05',
        hourKnown: true,
        lon: 10,
        tz: 'Europe/Berlin',
        placeId: 'nowhere',
      },
    });
    expect(await loadFromHash(`#/chart?s=${full}`)).toBe(true);
    expect(birth.value).toMatchObject({
      date: '2001-02-03',
      tz: 'Europe/Berlin',
      placeId: 'custom',
    });
  });

  it('ignores missing or invalid tokens', async () => {
    expect(await loadFromHash('#/chart')).toBe(false);
    expect(await loadFromHash('#/chart?s=garbage')).toBe(false);
    expect(rules.value).toEqual(DEFAULT_RULES);
  });
});

reset(() => {
  ui.route.value = 'chart';
});
