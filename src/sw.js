import { clientsClaim } from 'workbox-core'
import { registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, matchPrecache, precache } from 'workbox-precaching'

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()

const manifest = self.__WB_MANIFEST
const assets = new Map()
const shell = []
for (const entry of manifest) {
  const url = new URL(entry.url, self.location.origin)
  if (url.pathname === '/index.html') shell.push(entry)
  else {
    const key = new URL(url)
    if (entry.revision) key.searchParams.set('rev', entry.revision)
    assets.set(url.href, key.href)
  }
}
// Precache without registering a route that would override NetworkFirst.
precache(shell)
const files = new CacheFirst({
  cacheName: 'fieldwork-static-v1',
  plugins: [
    { cacheKeyWillBeUsed: async ({ request }) => assets.get(request.url) || request.url },
    new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 31536000, purgeOnQuotaError: true }),
  ],
})
registerRoute(({ url }) => assets.has(url.href), files)

// Warm the entire build, including lazy chunks, before taking over offline.
self.addEventListener('install', event => {
  for (const url of assets.keys()) {
    const [response, done] = files.handleAll({ request: new Request(url, { cache: 'reload' }), event })
    event.waitUntil(Promise.all([response, done]).then(([result]) => {
      if (!result.ok || result.headers.get('content-type')?.includes('text/html')) throw new Error('Missing app asset')
    }))
  }
})

const pages = new NetworkFirst({
  cacheName: 'fieldwork-shell-v1',
  networkTimeoutSeconds: 3,
  plugins: [{
    fetchDidSucceed: async ({ response }) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Invalid app shell')
      return response
    },
  }],
})
registerRoute(
  ({ sameOrigin, request, url }) => sameOrigin && request.mode === 'navigate' &&
    !/^\/(api|auth|assets|\.well-known)(\/|$)/.test(url.pathname),
  async ({ event }) => {
    // All client routes share one public shell. Never cache account URLs or API responses.
    const request = new Request(new URL('/index.html', self.location.origin), { cache: 'no-cache', credentials: 'omit' })
    try {
      return await pages.handle({ request, event })
    } catch {
      return (await matchPrecache('/index.html')) || Response.error()
    }
  },
)
