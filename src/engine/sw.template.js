/*
 * Service worker. The build fills in the three constants below (vite.config.ts).
 * Every Pages game shares one origin, so only ever touch caches named "<game id>:precache:".
 */
const GAME_ID = __GAME_ID__
const BUILD = __BUILD__
/** [path relative to this file, subresource integrity hash] for every output file */
const PRECACHE = __PRECACHE__

const PREFIX = `${GAME_ID}:precache:`
const CACHE = PREFIX + BUILD

// No skipWaiting here: a new version waits until the player taps "Update available".
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // 'reload' skips the HTTP cache; integrity refuses a stale or half-deployed file
    await cache.addAll(PRECACHE.map(([path, integrity]) =>
      new Request(new URL(path, self.registration.scope), { cache: 'reload', integrity })))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const options = { ignoreSearch: true, ignoreVary: true }
    let saved = await cache.match(request, options)
    if (!saved && request.mode === 'navigate') {
      saved = await cache.match(new URL('index.html', self.registration.scope).href, options)
    }
    return saved || fetch(request)
  })())
})
