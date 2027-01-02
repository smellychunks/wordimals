'use strict'
// Wordimals server: serves the built site and, in HISTORY_MODE=profile, keeps
// each player's word history on disk. No dependencies.
//
//   HISTORY_MODE  device (default) | profile
//   PORT          8080
//   DATA_DIR      /data          (profile mode: one JSON file per name)
//   STATIC_DIR    ./build

const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const path = require('path')
const zlib = require('zlib')
const { displayName, isValidName, normalizeName } = require('./names')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
  '.woff2': 'font/woff2',
}

const COMPRESSIBLE = new Set(['.js', '.css', '.html', '.json', '.svg', '.map'])
// Room for every word of every game (about 7,000), so a long history is never
// cut short or refused.
const MAX_BODY = 512 * 1024
const MAX_WORDS = 12000
const MAX_COUNT = 1000
const MAX_PROFILES = 10000
const GUESSES_FOR_MODE = { animals: 6, classic: 6, middling: 10, hexicon: 10 }
const MODES = Object.keys(GUESSES_FOR_MODE)
const RATE_LIMIT = 120 // requests per minute per client

const cleanCounts = (raw) => {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let size = 0
  for (const [word, n] of Object.entries(raw)) {
    if (size >= MAX_WORDS) break
    if (/^([mh]:)?\p{L}{2,12}$/u.test(word) && Number.isFinite(n) && n > 0) {
      out[word.toLowerCase()] = Math.min(Math.floor(n), MAX_COUNT)
      size++
    }
  }
  return out
}

const num = (n) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0
    ? Math.min(Math.floor(n), 1e7)
    : 0

// Stats are totals, so two copies can't be merged exactly: keep whichever has
// seen more games (the client does the same).
const cleanStats = (v, mode) => {
  if (!v || typeof v !== 'object' || !Array.isArray(v.winDistribution))
    return null
  return {
    winDistribution: Array.from({ length: GUESSES_FOR_MODE[mode] }, (_, i) =>
      num(v.winDistribution[i])
    ),
    gamesFailed: num(v.gamesFailed),
    currentStreak: num(v.currentStreak),
    bestStreak: num(v.bestStreak),
    totalGames: num(v.totalGames),
    successRate: Math.min(100, num(v.successRate)),
  }
}

const mergeStats = (oldAll, newAll) => {
  const out = {}
  for (const m of MODES) {
    const a = cleanStats(oldAll && oldAll[m], m)
    const b = cleanStats(newAll && newAll[m], m)
    if (a && b) out[m] = b.totalGames > a.totalGames ? b : a
    else if (a || b) out[m] = a || b
  }
  return out
}

const createApp = ({
  historyMode = 'device',
  dataDir = '/data',
  staticDir = path.join(process.cwd(), 'build'),
} = {}) => {
  const mode = historyMode === 'profile' ? 'profile' : 'device'
  const profilesDir = path.join(dataDir, 'profiles')
  if (mode === 'profile') fs.mkdirSync(profilesDir, { recursive: true })

  const fileFor = (name) =>
    path.join(
      profilesDir,
      crypto.createHash('sha256').update(normalizeName(name)).digest('hex') +
        '.json'
    )

  // Only a missing file means "new player". Any other read error is passed on,
  // so a passing disk problem can't make us overwrite someone's history.
  const readProfile = (file) => {
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch (e) {
      if (e.code === 'ENOENT') return null
      throw e
    }
    try {
      return JSON.parse(text)
    } catch (e) {
      // damaged: keep it for repair by hand and start again from the device
      fs.renameSync(file, `${file}.damaged-${Date.now()}`)
      console.error(`Damaged profile set aside: ${path.basename(file)}`)
      return null
    }
  }

  // Flushed to disk before the rename, so a power cut leaves either the old
  // file or the new one, never an empty one.
  const writeProfile = (file, record) => {
    const tmp = `${file}.${process.pid}.tmp`
    const fd = fs.openSync(tmp, 'w')
    try {
      fs.writeFileSync(fd, JSON.stringify(record))
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(tmp, file)
  }

  // Merge by taking the larger count per word, then write atomically.
  // Node runs this synchronously, so concurrent requests can't interleave.
  const sync = (name, counts, stats) => {
    const file = fileFor(name)
    const existing = readProfile(file)
    if (!existing && fs.readdirSync(profilesDir).length >= MAX_PROFILES) {
      const err = new Error('profile limit reached')
      err.status = 507
      throw err
    }
    const merged = { ...(existing ? cleanCounts(existing.counts) : {}) }
    for (const [w, n] of Object.entries(counts)) {
      merged[w] = Math.max(merged[w] || 0, n)
    }
    const record = {
      name: displayName(name), // latest capitalization typed
      counts: merged,
      stats: mergeStats(existing && existing.stats, stats),
      updated: new Date().toISOString(),
    }
    writeProfile(file, record)
    return { name: record.name, counts: merged, stats: record.stats }
  }

  const hits = new Map()
  const limited = (req) => {
    const key = req.socket.remoteAddress || 'unknown'
    const minute = Math.floor(Date.now() / 60000)
    const h = hits.get(key)
    if (!h || h.minute !== minute) {
      if (hits.size > 5000) hits.clear()
      hits.set(key, { minute, n: 1 })
      return false
    }
    return ++h.n > RATE_LIMIT
  }

  const json = (res, status, body) => {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      // after an error the request body may be unread, so don't reuse the line
      ...(status >= 400 ? { Connection: 'close' } : {}),
    })
    res.end(JSON.stringify(body))
  }

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let size = 0
      const chunks = []
      req.on('data', (c) => {
        size += c.length
        if (size > MAX_BODY) {
          if (!chunks.over) {
            chunks.over = true
            reject(Object.assign(new Error('too large'), { status: 413 }))
          }
        } else if (!chunks.over) chunks.push(c)
      })
      req.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
        } catch (e) {
          reject(Object.assign(new Error('bad json'), { status: 400 }))
        }
      })
      req.on('error', reject)
    })

  const api = async (req, res, pathname) => {
    if (limited(req)) return json(res, 429, { error: 'slow down' })
    if (pathname === '/api/config' && req.method === 'GET') {
      return json(res, 200, { historyMode: mode })
    }
    if (pathname === '/api/history/sync' && req.method === 'POST') {
      if (mode !== 'profile') return json(res, 404, { error: 'not enabled' })
      try {
        const body = await readBody(req)
        if (!isValidName(body.name))
          return json(res, 400, { error: 'bad name' })
        return json(
          res,
          200,
          sync(body.name, cleanCounts(body.counts), body.stats)
        )
      } catch (e) {
        if (!e.status) console.error('Sync failed:', e.message)
        return json(res, e.status || 500, {
          error: e.status ? e.message : 'server error',
        })
      }
    }
    return json(res, 404, { error: 'not found' })
  }

  // Each file is read and compressed once: the build never changes while the
  // server runs. Only files that exist get here, so this can't grow without end.
  const files = new Map()
  const loadFile = (file) => {
    let entry = files.get(file)
    if (!entry) {
      const data = fs.readFileSync(file)
      entry = {
        data,
        gzip:
          COMPRESSIBLE.has(path.extname(file)) && data.length > 1024
            ? zlib.gzipSync(data)
            : null,
        // weak: the gzipped and plain forms share it
        etag: `W/"${crypto
          .createHash('sha256')
          .update(data)
          .digest('base64url')
          .slice(0, 27)}"`,
      }
      files.set(file, entry)
    }
    return entry
  }

  const root = path.resolve(staticDir)

  const cacheControl = (file) => {
    // hashed build files never change
    if (file.startsWith(path.join(root, 'static') + path.sep)) {
      return 'public, max-age=31536000, immutable'
    }
    // The page opens from the phone's own copy at once and is refreshed in the
    // background, so a launch never waits for the server. Unlike the service
    // worker this also works over plain HTTP. An update shows on the next
    // launch.
    if (path.basename(file) === 'index.html') {
      return 'max-age=0, stale-while-revalidate=2592000'
    }
    return 'no-cache'
  }

  const isFile = (file) => {
    try {
      return fs.statSync(file).isFile()
    } catch (e) {
      return false
    }
  }

  const fail = (res, status, text) => {
    res.writeHead(status, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(text)
  }

  const serveStatic = (req, res, pathname) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return fail(res, 405, 'method not allowed')
    }
    const rel = decodeURIComponent(pathname) // throws on bad input: 400 below
    let file = path.join(root, path.normalize(rel))
    if (file !== root && !file.startsWith(root + path.sep)) {
      return fail(res, 403, 'forbidden')
    }
    if (rel.includes('\0') || !isFile(file)) {
      // A missing script (e.g. from before an update) must fail as missing:
      // sent as the page instead, it would leave the app blank.
      if (path.extname(file) || rel.startsWith('/static/')) {
        return fail(res, 404, 'not found')
      }
      file = path.join(root, 'index.html') // single-page app fallback
      if (!isFile(file)) return fail(res, 404, 'not found')
    }
    const { data, gzip, etag } = loadFile(file)
    const headers = {
      'Cache-Control': cacheControl(file),
      ETag: etag,
      Vary: 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
    }
    const known = String(req.headers['if-none-match'] || '')
    if (known.split(',').some((t) => t.trim() === etag)) {
      res.writeHead(304, headers)
      return res.end()
    }
    const useGzip =
      gzip && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))
    const body = useGzip ? gzip : data
    res.writeHead(200, {
      ...headers,
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Content-Length': body.length,
      ...(useGzip ? { 'Content-Encoding': 'gzip' } : {}),
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  }

  return http.createServer((req, res) => {
    // One bad request must never take the server down.
    try {
      const pathname = new URL(req.url, 'http://x').pathname
      if (pathname.startsWith('/api/')) {
        api(req, res, pathname).catch((e) => {
          console.error('Request failed:', e.message)
          if (!res.headersSent) fail(res, 500, 'server error')
        })
        return
      }
      serveStatic(req, res, pathname)
    } catch (e) {
      const bad = e instanceof URIError || e.code === 'ERR_INVALID_URL'
      if (!bad) console.error('Request failed:', e.message)
      if (!res.headersSent) {
        fail(res, bad ? 400 : 500, bad ? 'bad request' : 'server error')
      } else res.destroy()
    }
  })
}

module.exports = { createApp, cleanCounts }

if (require.main === module) {
  const port = Number(process.env.PORT) || 8080
  const mode = process.env.HISTORY_MODE || 'device'
  if (!['device', 'profile'].includes(mode)) {
    console.error(`HISTORY_MODE must be "device" or "profile", got "${mode}"`)
    process.exit(1)
  }
  const server = createApp({
    historyMode: mode,
    dataDir: process.env.DATA_DIR || '/data',
    staticDir: process.env.STATIC_DIR || path.join(__dirname, '..', 'build'),
  }).listen(port, () => console.log(`Wordimals on :${port} (history: ${mode})`))

  // Stop at once when the container is stopped. Without this Node ignores the
  // signal as the container's first process, and Docker waits, then kills it.
  const stop = () => {
    server.close(() => process.exit(0))
    server.closeIdleConnections()
    setTimeout(() => process.exit(0), 3000).unref()
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}
