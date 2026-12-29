/* Wordimals service worker: lets the installed app open even when the server
 * is slow or out of reach, instead of showing a blank screen.
 *
 * - Page: network first, but only wait briefly; otherwise the saved copy.
 * - /static/ files (names contain a content hash): saved copy first.
 * - /api/ is never touched.
 *
 * A new page replaces the saved one only after all its scripts are saved, so
 * the saved page always has matching files. */
const CACHE = 'wordimals-v1'
const PAGE = '/'
const WAIT_MS = 1500
const ICON = '/logo192.png' // shown on the loading screen

const assetsIn = (html) =>
  Array.from(new Set(html.match(/\/static\/[^"'\s>]+\.(?:js|css)/g) || []))

const savePage = async (response) => {
  const html = await response.clone().text()
  const assets = assetsIn(html)
  if (!assets.length) return // not our page (e.g. a proxy's sign-in page)
  const cache = await caches.open(CACHE)
  await Promise.all(
    [...assets, ICON].map(async (url) => {
      if (await cache.match(url)) return
      const res = await fetch(url)
      const type = res.headers.get('content-type') || ''
      if (!res.ok || type.includes('text/html')) throw new Error(url)
      await cache.put(url, res)
    })
  )
  await cache.put(PAGE, response)
  // drop files from older builds
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/static/') && !assets.includes(path)) {
      await cache.delete(req)
    }
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(fetch(PAGE, { cache: 'no-store' }).then(savePage))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

const openPage = async (event) => {
  const saved = await (await caches.open(CACHE)).match(PAGE)
  const network = fetch(event.request).then((res) => {
    if (res.ok && !res.redirected) {
      event.waitUntil(savePage(res.clone()).catch(() => undefined))
    }
    return res
  })
  if (!saved) return network
  const fallback = new Promise((resolve) =>
    setTimeout(() => resolve(saved), WAIT_MS)
  )
  return Promise.race([
    network.then((res) => (res.status >= 500 ? saved : res)).catch(() => saved),
    fallback,
  ])
}

const openAsset = async (request) => {
  const cache = await caches.open(CACHE)
  return (await cache.match(request)) || fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') event.respondWith(openPage(event))
  else if (url.pathname.startsWith('/static/') || url.pathname === ICON) {
    event.respondWith(openAsset(request))
  }
})
