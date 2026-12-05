const cacheName = 'pulz-shell-__VERSION__'
const files = /* FILES */ []
const paths = new Set(files.map(file => new URL(file, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(file => new Request(file, { cache: 'reload' })))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('pulz-shell-') && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const home = request.mode === 'navigate' && url.origin === self.location.origin &&
    (url.pathname === '/' || url.pathname === '/index.html')
  if (!home && !paths.has(request.url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(home ? 'index.html' : request) ?? fetch(request)
  })())
})
