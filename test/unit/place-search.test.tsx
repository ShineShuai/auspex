// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  cityIdOf,
  loadCities,
  normalize,
  searchCities,
  setCityImporter,
} from '../../src/data/cities';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { encodeShared } from '../../src/engine/share';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { InputPanel } from '../../src/ui/components/InputPanel';
import { cityIndex, cityLoad } from '../../src/ui/components/PlaceSearch';
import { LearnPage } from '../../src/ui/pages/LearnPage';
import { loadFromHash } from '../../src/ui/share';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

describe('city search (pure)', () => {
  it('normalizes accents, apostrophes and case', () => {
    expect(normalize('Ürümqi')).toBe('urumqi');
    expect(normalize('Xi’an')).toBe('xian');
    expect(normalize('  Frankfurt AM Main ')).toBe('frankfurt am main');
  });

  it('prefix matches come first and keep the population order', async () => {
    const idx = await loadCities();
    const sh = searchCities(idx, 'sh', 5);
    expect(sh[0]?.name).toBe('Shanghai');
    expect(sh.every((c) => normalize(c.name).startsWith('sh'))).toBe(true);
    const inside = searchCities(idx, 'main', 8).map((c) => c.name);
    expect(inside).toContain('Frankfurt am Main');
  });

  it('Chinese queries match Chinese names; a trailing 市 is ignored', async () => {
    const idx = await loadCities();
    expect(searchCities(idx, '成都')[0]?.name).toBe('Chengdu');
    expect(searchCities(idx, '成都市')[0]?.name).toBe('Chengdu');
    expect(searchCities(idx, '深圳')[0]?.name).toBe('Shenzhen');
    expect(searchCities(idx, '法兰克福')[0]?.country).toBe('DE');
  });

  it('empty and unknown queries give no results', async () => {
    const idx = await loadCities();
    expect(searchCities(idx, '   ')).toEqual([]);
    expect(searchCities(idx, 'zzzzzzzz')).toEqual([]);
  });

  it('every city carries a valid time zone and China is Asia/Shanghai', async () => {
    const idx = await loadCities();
    expect(idx.byId.get(1816670)?.tz).toBe('Asia/Shanghai'); // Beijing
    expect(idx.byId.get(1529102)?.tz).toBe('Asia/Shanghai'); // Ürümqi, not Asia/Urumqi
    expect(cityIdOf('city:1816670')).toBe(1816670);
    expect(cityIdOf('city:abc')).toBeNull();
    expect(cityIdOf('beijing')).toBeNull();
  });
});

describe('place search in the input panel', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
  });

  const type = async (text: string) => {
    const input = root.querySelector('.city-search input');
    if (!(input instanceof HTMLInputElement)) throw new Error('no search input');
    await act(() => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(40);
  };

  it('finds Frankfurt and fills longitude and zone', async () => {
    render(<InputPanel />, root);
    await type('frank');
    const first = root.querySelector('.city-results button');
    expect(first?.textContent).toContain('Frankfurt am Main');
    await act(() => {
      if (first instanceof HTMLElement) first.click();
    });
    expect(birth.value.tz).toBe('Europe/Berlin');
    expect(birth.value.lon).toBeCloseTo(8.68, 1);
    expect(birth.value.placeId).toBe('city:2925533');
    expect(root.textContent).toContain('City: Frankfurt am Main');
    expect(root.querySelector('.city-results')).toBeNull();
  });

  it('Chinese: 成都 sets Beijing time zone, and the zh interface shows Chinese names', async () => {
    lang.value = 'zh';
    render(<InputPanel />, root);
    await type('成都');
    const first = root.querySelector('.city-results button');
    expect(first?.textContent).toContain('成都');
    await act(() => {
      if (first instanceof HTMLElement) first.click();
    });
    expect(birth.value.tz).toBe('Asia/Shanghai');
    expect(birth.value.lon).toBeCloseTo(104.07, 1);
    expect(root.textContent).toContain('城市：成都');
  });

  it('says so when nothing matches, and keeps the manual fields usable', async () => {
    render(<InputPanel />, root);
    await type('zzzzzzzz');
    expect(root.textContent).toContain('No city found');
    expect(root.querySelector('input[type="number"]')).not.toBeNull();
  });

  it('shows the attribution required by the GeoNames licence', () => {
    render(<InputPanel />, root);
    expect(root.textContent).toContain('GeoNames (CC BY 4.0)');
  });

  it('a link that names a city keeps it and resolves its name after the list loads', async () => {
    cityIndex.value = null;
    const token = await encodeShared({
      v: 1,
      rules: rules.value,
      birth: {
        date: '1995-06-15',
        time: '12:00',
        hourKnown: true,
        lon: 104.07,
        tz: 'Asia/Shanghai',
        placeId: 'city:1815286',
      },
    });
    render(<InputPanel />, root);
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(birth.value.placeId).toBe('city:1815286');
    await sleep(60);
    expect(root.textContent).toContain('City: Chengdu');
  });
});

describe('Learn page credits', () => {
  it('credits GeoNames (CC BY 4.0), explains the China time-zone rule and the pre-1929 caveat', () => {
    document.body.replaceChildren();
    const root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    render(<LearnPage />, root);
    const text = root.textContent ?? '';
    expect(text).toContain('GeoNames');
    expect(text).toContain('CC BY 4.0');
    expect(text).toContain('Asia/Shanghai');
    expect(text).toContain('Before 1929');
    lang.value = 'zh';
    render(<LearnPage />, root);
    expect(root.textContent).toContain('数据来源与致谢');
  });
});

describe('when the city list cannot be loaded (a dropped connection, or a chunk that no longer exists)', () => {
  let root: HTMLElement;
  let calls = 0;
  let broken = true; // while true the import fails; flip it to simulate the network coming back
  const flaky = () => {
    calls++;
    return broken
      ? Promise.reject(new Error('Failed to fetch dynamically imported module'))
      : import('../../data/cities.json');
  };

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    calls = 0;
    broken = true;
    cityIndex.value = null;
    cityLoad.value = 'idle';
    setCityImporter(flaky);
  });

  const type = async (text: string) => {
    const input = root.querySelector('.city-search input');
    if (!(input instanceof HTMLInputElement)) throw new Error('no search input');
    await act(() => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(30);
  };

  it('data layer: a failed import is forgotten, so the next call can succeed', async () => {
    await expect(loadCities()).rejects.toThrow('Failed to fetch');
    broken = false; // same importer, no reset: the cache itself must not keep the failure
    const idx = await loadCities();
    expect(idx.cities.length).toBeGreaterThan(5000);
    expect(calls).toBe(2);
  });

  it('shows the failure and a retry button, keeps the manual longitude and zone usable', async () => {
    render(<InputPanel />, root);
    await type('frank');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('could not be loaded');
    expect(root.textContent).not.toContain('No city found');
    expect(root.querySelector('input[type="number"]')).not.toBeNull();
    expect(root.querySelector('input[type="text"]')).not.toBeNull();
    expect(cityLoad.value).toBe('failed');
  });

  it('retry loads the list again and shows the results', async () => {
    render(<InputPanel />, root);
    await type('frank');
    broken = false;
    const retry = root.querySelector('[role="alert"] button');
    expect(retry).not.toBeNull();
    await act(() => {
      if (retry instanceof HTMLElement) retry.click();
    });
    await sleep(60);
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('.city-results button')?.textContent).toContain('Frankfurt am Main');
  });

  it('a city named by a link does not trigger a load on every render (no retry storm)', async () => {
    birth.value = { ...DEFAULT_BIRTH, placeId: 'city:1815286' };
    render(<InputPanel />, root);
    await sleep(30);
    for (let i = 0; i < 4; i++) {
      await act(() => {
        birth.value = { ...birth.value, time: `0${i}:00` };
      });
    }
    expect(calls).toBe(1);
    expect(root.textContent).toContain('City #1815286'); // the fallback label, no crash
  });

  it('focusing the search box starts loading before the first keystroke', async () => {
    broken = false;
    render(<InputPanel />, root);
    const input = root.querySelector('.city-search input');
    await act(() => {
      if (input instanceof HTMLElement) input.dispatchEvent(new FocusEvent('focus'));
    });
    await sleep(60);
    expect(cityIndex.value).not.toBeNull();
  });

  it('the Chinese interface says it too', async () => {
    lang.value = 'zh';
    render(<InputPanel />, root);
    await type('成都');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('城市列表加载失败');
  });
});

describe('city search while the list is loading', () => {
  it('shows nothing for a query that was cleared before the list arrived', async () => {
    let arrive = (): void => {};
    setCityImporter(
      () =>
        new Promise((resolve) => {
          arrive = () => resolve({ tz: ['UTC'], rows: [[1, 'Shanghai', '', 'CN', 0, 0, 0]] });
        }),
    );
    cityIndex.value = null;
    cityLoad.value = 'idle';
    const root = document.createElement('div');
    render(<InputPanel />, root);
    const input = root.querySelector('.city-search input') as HTMLInputElement;
    for (const text of ['sh', '']) {
      await act(() => {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    arrive();
    await sleep(0);
    expect(root.querySelectorAll('.city-results li')).toHaveLength(0);
    setCityImporter(null);
  });
});
