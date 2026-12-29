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
const gzipCache = new Map()
const MAX_BODY = 64 * 1024
const MAX_WORDS = 2000
const MAX_COUNT = 1000
const MAX_PROFILES = 10000
const GUESSES_FOR_MODE = { animals: 6, classic: 6, middling: 10, hexicon: 10 }
const MODES = Object.keys(GUESSES_FOR_MODE)
const RATE_LIMIT = 120 // requests per minute per client

const cleanCounts = (raw) => {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [word, n] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_WORDS) break
    if (/^([mh]:)?\p{L}{2,12}$/u.test(word) && Number.isFinite(n) && n > 0) {
      out[word.toLowerCase()] = Math.min(Math.floor(n), MAX_COUNT)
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

  const readProfile = (file) => {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (e) {
      return null
    }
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
    const tmp = `${file}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(record))
    fs.renameSync(tmp, file)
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
      Connection: 'close',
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
        return json(res, e.status || 500, { error: e.message })
      }
    }
    return json(res, 404, { error: 'not found' })
  }

  const serveStatic = (req, res, pathname) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405)
      return res.end()
    }
    let rel
    try {
      rel = decodeURIComponent(pathname)
    } catch (e) {
      res.writeHead(400)
      return res.end()
    }
    let file = path.join(staticDir, path.normalize(rel))
    if (!file.startsWith(path.resolve(staticDir))) {
      res.writeHead(403)
      return res.end()
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      // A missing script (e.g. from before an update) must fail as missing:
      // sent as the page instead, it would leave the app blank.
      if (path.extname(file) || rel.startsWith('/static/')) {
        res.writeHead(404, { 'Cache-Control': 'no-store' })
        return res.end('not found')
      }
      file = path.join(staticDir, 'index.html') // single-page app fallback
    }
    fs.readFile(file, (err, raw) => {
      let data = raw
      if (err) {
        res.writeHead(404)
        return res.end('not found')
      }
      const ext = path.extname(file)
      // compress text assets (the Middling dictionary is over 1 MB of JS)
      const gzip =
        COMPRESSIBLE.has(ext) &&
        data.length > 1024 &&
        /\bgzip\b/.test(req.headers['accept-encoding'] || '')
      if (gzip) {
        // the build never changes while the server runs, so compress once
        if (!gzipCache.has(file)) gzipCache.set(file, zlib.gzipSync(data))
        data = gzipCache.get(file)
      }
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
        Vary: 'Accept-Encoding',
        // hashed build assets never change; everything else must revalidate
        'Cache-Control': file.includes(`${path.sep}static${path.sep}`)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(req.method === 'HEAD' ? undefined : data)
    })
  }

  return http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://x').pathname
    if (pathname.startsWith('/api/')) return api(req, res, pathname)
    return serveStatic(req, res, pathname)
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
  createApp({
    historyMode: mode,
    dataDir: process.env.DATA_DIR || '/data',
    staticDir: process.env.STATIC_DIR || path.join(__dirname, '..', 'build'),
  }).listen(port, () => console.log(`Wordimals on :${port} (history: ${mode})`))
}
