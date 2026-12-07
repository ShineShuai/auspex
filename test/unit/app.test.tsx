// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { pillarName } from '../../src/engine/ganzhi';
import { DEFAULT_RULES, profileId } from '../../src/engine/profile';
import { decodeShared, encodeShared } from '../../src/engine/share';
import { App } from '../../src/ui/app';
import {
  birth,
  DEFAULT_BIRTH,
  loadFromHash,
  pick,
  rules,
  shareMode,
  updateBirth,
  updateRules,
} from '../../src/ui/chartState';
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
    pick.value = undefined;
    shareMode.value = 'rules';
    location.hash = '';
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
    expect(root.querySelectorAll('.receipt li')).toHaveLength(4);
  });

  it('switches language', async () => {
    render(<App />, root);
    const button = root.querySelector('header button');
    expect(button?.textContent).toBe('中文');
    await act(() => {
      if (button instanceof HTMLElement) button.click();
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
    const before = profileId(DEFAULT_RULES);
    expect(root.textContent).toContain(before);
    await act(() => updateRules({ solar: 'civil' }));
    expect(root.textContent).toContain(profileId({ ...DEFAULT_RULES, solar: 'civil' }));
    expect(root.textContent).not.toContain(before);
  });

  it('the default share link carries rules only; the birth option adds the birth data', async () => {
    render(<App />, root);
    const linkValue = (): string => {
      const input = root.querySelector('input.link');
      return input instanceof HTMLInputElement ? input.value : '';
    };
    const token = (): string => new URLSearchParams(linkValue().split('?')[1]).get('s') ?? '';
    await waitUntil(() => token() !== '');
    const rulesOnly = await decodeShared(token());
    expect(rulesOnly).toEqual({ v: 1, rules: DEFAULT_RULES });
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
