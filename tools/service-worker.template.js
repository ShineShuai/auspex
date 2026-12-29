// The service worker of auspex. The build fills in the two constants (tools/service-worker.mjs).
//
// What it does: on the first visit it saves every file of the build, so that the app opens and works without a network
// (a cold start, a reload, the pages and data that were never used before). Afterwards it serves the files from the
// device and the network is not asked.
//
// A new build has a new VERSION, so a new worker and a new cache. The new worker waits: a page that is open keeps the
// files it was loaded with (the files of a build and the data chunks it asks for later belong together) until the user
// chooses to update (the page sends SKIP_WAITING, see src/ui/updateState.ts). Then the old caches are deleted.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'auspex-';
const CACHE = `${PREFIX}${VERSION}`;

// The files under assets/ have the hash of their content in the name: the copy that the browser's own cache holds is the
// right one. The others (the page, the manifest, the icons) keep their names, so they are fetched past that cache.
const request = (file) => new Request(file, file.startsWith('assets/') ? {} : { cache: 'reload' });

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map(request))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request: req } = event;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(answer(req));
});

async function answer(req) {
  const cache = await caches.open(CACHE);
  // A page load: the app is one page, whatever the hash or the query.
  if (req.mode === 'navigate') {
    const page = await cache.match('index.html');
    if (!page) return fetch(req);
    // A host may redirect index.html to "/" (Cloudflare does), and a browser refuses a redirected answer to a page
    // load: a copy of the answer does not carry the mark.
    return page.redirected ? new Response(page.body, page) : page;
  }
  return (await cache.match(req, { ignoreSearch: true })) || fetch(req);
}
