// The service worker of the app (tools/service-worker.template.js), run against a small fake of its environment: what it
// saves, what it answers, what it deletes, when it takes over.
import { beforeEach, describe, expect, it } from 'vitest';

// Vitest hands over no Node types here (@types/node is not installed): the file goes through a computed module name.
const nodeFs = 'node:fs';
const { readFileSync } = (await import(nodeFs)) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const TEMPLATE = readFileSync(
  new URL('../../tools/service-worker.template.js', import.meta.url),
  'utf8',
);

const ORIGIN = 'https://example.test';
const SCOPE = `${ORIGIN}/app/`;
const FILES = ['assets/app-1a2b.js', 'assets/data-3c4d.js', 'index.html', 'manifest.webmanifest'];

class FakeRequest {
  url: string;
  method: string;
  mode: string;
  cache: string;
  constructor(
    input: string | FakeRequest,
    init: { method?: string; mode?: string; cache?: string } = {},
  ) {
    this.url = typeof input === 'string' ? new URL(input, `${SCOPE}sw.js`).href : input.url;
    this.method = init.method ?? 'GET';
    this.mode = init.mode ?? 'cors';
    this.cache = init.cache ?? 'default';
  }
}
interface Stored {
  url: string;
  body: string;
}

function makeWorld(version: string, existing: Record<string, string[]> = {}) {
  const stores = new Map<string, Map<string, Stored>>();
  for (const [name, urls] of Object.entries(existing)) {
    stores.set(name, new Map(urls.map((u) => [u, { url: u, body: 'old' }])));
  }
  const fetched: { url: string; cache: string }[] = [];
  const network = async (req: FakeRequest): Promise<Stored> => {
    fetched.push({ url: req.url, cache: req.cache });
    return { url: req.url, body: 'network' };
  };
  const key = (input: string | FakeRequest, ignoreSearch = false) => {
    const u = new URL(
      typeof input === 'string' ? new URL(input, `${SCOPE}sw.js`).href : input.url,
    );
    if (ignoreSearch) u.search = '';
    return u.href;
  };
  const cacheOf = (name: string) => {
    const store = stores.get(name) as Map<string, Stored>;
    return {
      addAll: async (reqs: FakeRequest[]) => {
        for (const r of reqs) store.set(key(r), await network(r));
      },
      match: async (input: string | FakeRequest, opts: { ignoreSearch?: boolean } = {}) => {
        for (const [k, v] of store)
          if (key(k, opts.ignoreSearch) === key(input, opts.ignoreSearch)) return v;
        return undefined;
      },
    };
  };
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return cacheOf(name);
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const listeners = new Map<string, (event: unknown) => void>();
  const calls = { skipWaiting: 0, claim: 0 };
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn),
    skipWaiting: async () => void calls.skipWaiting++,
    clients: { claim: async () => void calls.claim++ },
  };
  const code = TEMPLATE.replace('__VERSION__', version).replace(
    '__FILES__',
    JSON.stringify(FILES),
  );
  new Function('self', 'caches', 'fetch', 'Request', code)(self, caches, network, FakeRequest);
  const run = async (type: string, event: Record<string, unknown>) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Stored> | undefined;
    listeners.get(type)?.({
      ...event,
      waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<Stored>) => {
        answer = p;
      },
    });
    await Promise.all(waits);
    return answer ? await answer : undefined;
  };
  return { stores, fetched, calls, run };
}

describe('the service worker', () => {
  let world: ReturnType<typeof makeWorld>;
  beforeEach(async () => {
    world = makeWorld('v2', { 'auspex-v1': ['x'], 'other-app': ['y'] });
    await world.run('install', {});
  });

  it('saves every file of the build in the cache of its version, the hashed ones through the HTTP cache', () => {
    expect([...(world.stores.get('auspex-v2')?.keys() ?? [])].sort()).toEqual(
      FILES.map((f) => `${SCOPE}${f}`).sort(),
    );
    const mode = (file: string) => world.fetched.find((f) => f.url.endsWith(file))?.cache;
    expect(mode('assets/app-1a2b.js')).toBe('default'); // the hash in the name makes the copy at hand the right one
    expect(mode('index.html')).toBe('reload'); // a name that stays the same must not come from a stale copy
    expect(mode('manifest.webmanifest')).toBe('reload');
  });

  it('does not take over until told to: an open page keeps the files it was loaded with', () => {
    expect(world.calls.skipWaiting).toBe(0);
  });

  it('takes over on SKIP_WAITING, and on nothing else', async () => {
    await world.run('message', { data: { type: 'SOMETHING' } });
    await world.run('message', { data: undefined });
    expect(world.calls.skipWaiting).toBe(0);
    await world.run('message', { data: { type: 'SKIP_WAITING' } });
    expect(world.calls.skipWaiting).toBe(1);
  });

  it('deletes the caches of older versions when it activates, and no cache that is not its own', async () => {
    await world.run('activate', {});
    expect([...world.stores.keys()].sort()).toEqual(['auspex-v2', 'other-app']);
    expect(world.calls.claim).toBe(1);
  });

  const get = (path: string, init: { method?: string; mode?: string } = {}) => ({
    request: new FakeRequest(path.startsWith('http') ? path : `${ORIGIN}/app/${path}`, init),
  });

  it('answers a file from the cache, without the network, and ignores a query', async () => {
    const before = world.fetched.length;
    const answer = await world.run('fetch', get('assets/data-3c4d.js?v=9'));
    expect(answer?.body).toBe('network'); // what the install saved (the fake network says so)
    expect(world.fetched.length).toBe(before);
  });

  it('answers a page load with the page of the app, whatever the address after it', async () => {
    for (const path of ['', 'index.html', '?utm=1']) {
      const answer = await world.run('fetch', get(path, { mode: 'navigate' }));
      expect(answer?.url).toBe(`${SCOPE}index.html`);
    }
  });

  it('answers a page load with a plain copy when the saved page came by a redirect', async () => {
    const page = world.stores.get('auspex-v2')?.get(`${SCOPE}index.html`);
    Object.assign(page ?? {}, { redirected: true, status: 200 });
    const answer = await world.run('fetch', get('', { mode: 'navigate' }));
    const copy = answer as unknown as Response;
    expect(copy.redirected).toBe(false);
    expect(await copy.text()).toBe('network');
  });

  it('asks the network for a file that it does not have', async () => {
    const answer = await world.run('fetch', get('assets/never-saved.js'));
    expect(world.fetched.at(-1)?.url).toBe(`${SCOPE}assets/never-saved.js`);
    expect(answer?.body).toBe('network');
  });

  it('leaves alone what is not a GET of its own origin', async () => {
    expect(
      await world.run('fetch', get('assets/app-1a2b.js', { method: 'POST' })),
    ).toBeUndefined();
    expect(await world.run('fetch', get('https://elsewhere.test/x.js'))).toBeUndefined();
  });
});
