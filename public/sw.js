/* Wordimals service worker: opens the installed app from a copy saved on the
 * device, so a launch never waits for the server. Needs HTTPS.
 *
 * - Page: the saved copy at once; a newer one is fetched in the background and
 *   shown on the next launch.
 * - /static/ files (names contain a content hash): saved copy first.
 * - /api/ is never touched.
 *
 * A new page replaces the saved one only after all its files are saved, so the
 * saved page always works by itself. */
const CACHE = 'wordimals-v2'
const PAGE = '/'
const ICON = '/logo192.png' // shown on the loading screen
const MANIFEST = '/asset-manifest.json' // lists every file of the build
const KEEP = '/__files' // our own note of the files the saved page needs

const isCode = (url) => /^\/static\/.+\.(?:js|css)$/.test(url)

// Files named in the page, plus the ones it loads later (Middling, Hexicon).
const filesFor = async (html) => {
  const inPage = (html.match(/\/static\/[^"'\s>]+/g) || []).filter(isCode)
  if (!inPage.length) return null // not our page (e.g. a proxy's sign-in page)
  const res = await fetch(MANIFEST, { cache: 'no-store' })
  if (!res.ok) throw new Error(MANIFEST)
  const all = Object.values((await res.json()).files).filter(isCode)
  // the server was updated between the two requests: try again next time
  if (!inPage.every((url) => all.includes(url))) throw new Error('mixed build')
  return all
}

const savePage = async (response) => {
  const html = await response.clone().text()
  const cache = await caches.open(CACHE)
  const saved = await cache.match(PAGE)
  if (saved && (await saved.text()) === html) return
  const files = await filesFor(html)
  if (!files) return
  await Promise.all(
    [...files, ICON].map(async (url) => {
      if (await cache.match(url)) return
      const res = await fetch(url)
      const type = res.headers.get('content-type') || ''
      if (!res.ok || type.includes('text/html')) throw new Error(url)
      await cache.put(url, res)
    })
  )
  const note = await cache.match(KEEP)
  const previous = note ? await note.json() : []
  await cache.put(PAGE, response)
  await cache.put(KEEP, new Response(JSON.stringify(files)))
  // Drop files from older builds, but not from the one before this: the page
  // on screen may still need to load some of them.
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname
    if (isCode(path) && !files.includes(path) && !previous.includes(path)) {
      await cache.delete(req)
    }
  }
}

const refresh = async () => {
  const res = await fetch(PAGE, { cache: 'no-cache' })
  if (res.ok && !res.redirected) await savePage(res)
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(refresh())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('wordimals-') && name !== CACHE) {
          await caches.delete(name)
        }
      }
      await self.clients.claim()
    })()
  )
})

const openPage = async (request) => {
  const saved = await (await caches.open(CACHE)).match(PAGE)
  return saved || fetch(request)
}

const openFile = async (request) => {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request)
  if (saved) return saved
  const res = await fetch(request)
  // The saved page asks for a file that no longer exists: forget that page so
  // the automatic reload gets the current one.
  if (res.status === 404) await cache.delete(PAGE)
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith(openPage(request))
    event.waitUntil(refresh().catch(() => undefined))
  } else if (isCode(url.pathname) || url.pathname === ICON) {
    event.respondWith(openFile(request))
  }
})
