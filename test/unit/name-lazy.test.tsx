// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { encodeShared } from '../../src/engine/share';
import '../../src/ui/chartState'; // registers the chart hook, which supplies the rules of a link
import { nameInput } from '../../src/ui/components/NameShare';
import { collectShared, loadFromHash } from '../../src/ui/shareHooks';
import { lang } from '../../src/ui/state';

// The sources by path from the project root ("/src/main.tsx").
const sources = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** The files a module loads at start-up: static value imports; type-only imports and dynamic import() are left out. */
function staticImports(file: string): string[] {
  const found: string[] = [];
  const re = /^(?:import|export)\s(?!type\s)[^;]*?from\s+'([^']+)'|^import\s+'([^']+)'/gm;
  for (const m of (sources[file] ?? '').matchAll(re)) {
    const spec = m[1] ?? m[2];
    if (!spec?.startsWith('.')) continue;
    const base = new URL(spec, `file://${file}`).pathname;
    const hit = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find((p) => p in sources);
    if (hit) found.push(hit);
  }
  return found;
}

function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const todo = [entry];
  for (let file = todo.pop(); file; file = todo.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    todo.push(...staticImports(file));
  }
  return new Set([...seen].map((f) => f.slice(1)));
}

describe('the name page is a lazy chunk', () => {
  const eager = reachable('/src/main.tsx');

  it('the start-up code reaches neither the name engine, the name state nor the name components', () => {
    const leaked = [...eager].filter(
      (f) =>
        f.startsWith('src/engine/name/') ||
        f === 'src/ui/nameState.ts' ||
        f.startsWith('src/worker/') ||
        (/^src\/ui\/components\/(Name|Suggest)/.test(f) && f !== 'src/ui/components/NameShare.ts'),
    );
    expect(leaked).toEqual([]);
  });

  it('the share hook of the name is eager (a link with a name works on every route)', () => {
    expect(eager.has('src/ui/components/NameShare.ts')).toBe(true);
    expect(eager.has('src/ui/pages/NamePage.tsx')).toBe(true);
  });

  it('the wrapper has no static import of the character data (it would land in the main bundle)', () => {
    expect(sources['/src/ui/pages/NamePage.tsx']).not.toMatch(/^import .*\/data\//m);
  });

  it('a link applies and collects the name without the page', async () => {
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      name: { surname: '王', given: '一' },
    });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    expect(nameInput.value).toEqual({ surname: '王', given: '一' });
    expect(collectShared({ includeBirth: true })?.name).toEqual({ surname: '王', given: '一' });
  });
});

describe('NamePage loads its body on the first visit', () => {
  let root: HTMLElement;

  beforeEach(() => {
    vi.resetModules();
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
  });
  afterEach(() => {
    render(null, root);
    vi.doUnmock('../../src/ui/components/NameBody');
  });

  const wait = (cond: () => boolean) =>
    act(async () => {
      for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
    });

  it('says that it loads, then shows the page', async () => {
    const { NamePage } = await import('../../src/ui/pages/NamePage');
    await act(() => render(<NamePage />, root));
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Loading the name page…');
    await wait(() => root.querySelector('.name-layout') !== null);
    expect(root.querySelector('.name-layout')).not.toBeNull();
    expect(root.querySelector('[role="status"]')).toBeNull();
  });

  it('asks for the character data together with the page chunk, not after the page has run (B-S23)', async () => {
    const asked: string[] = [];
    vi.doMock('../../data/chars.json', () => {
      asked.push('chars');
      return { default: {} };
    });
    vi.doMock('../../data/chars-elements.json', () => {
      asked.push('elements');
      return { default: {} };
    });
    const { loadNameBody } = await import('../../src/ui/pages/NamePage');
    expect(asked).toEqual([]); // nothing before the page is asked for
    loadNameBody(); // no component is rendered: only the wrapper can have asked
    for (let i = 0; i < 50 && asked.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
    expect(asked.sort()).toEqual(['chars', 'elements']);
    loadNameBody(); // a second call does not ask again
    await new Promise((r) => setTimeout(r, 20));
    expect(asked).toHaveLength(2);
    vi.doUnmock('../../data/chars.json');
    vi.doUnmock('../../data/chars-elements.json');
  });

  it('reports a failed load and loads again on Retry', async () => {
    let fail = true;
    vi.doMock('../../src/ui/components/NameBody', () => {
      if (fail) throw new Error('chunk failed');
      return { NameBody: () => <p id="body">body</p> };
    });
    const { NamePage } = await import('../../src/ui/pages/NamePage');
    await act(() => render(<NamePage />, root));
    await wait(() => root.querySelector('[role="alert"]') !== null);
    expect(root.querySelector('[role="alert"]')?.textContent).toBe(
      'The name page could not be loaded.',
    );
    fail = false;
    vi.resetModules();
    await act(() => (root.querySelector('button') as HTMLElement).click());
    await wait(() => root.querySelector('#body') !== null);
    expect(root.querySelector('#body')).not.toBeNull();
  });
});
