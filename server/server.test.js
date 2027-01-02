'use strict'
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const net = require('net')
const os = require('os')
const path = require('path')
const { createApp } = require('./server')
const { normalizeName, displayName, isValidName } = require('./names')

const start = (historyMode) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-data-'))
  const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-static-'))
  fs.writeFileSync(path.join(staticDir, 'index.html'), '<h1>hi</h1>')
  const server = createApp({ historyMode, dataDir, staticDir })
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        server,
        dataDir,
        base: `http://127.0.0.1:${server.address().port}`,
      })
    )
  )
}
const post = (base, body) =>
  fetch(`${base}/api/history/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

test('name rules match the client', () => {
  assert.strictEqual(normalizeName('  Sam  &  ALEX '), 'sam & alex')
  assert.strictEqual(displayName('  Mom   &  Dad '), 'Mom & Dad')
  assert.strictEqual(normalizeName('José'), normalizeName('José'))
  assert.ok(isValidName("Mom & Dad's"))
  assert.ok(!isValidName('   '))
  assert.ok(!isValidName('a\u0000b'))
  assert.ok(!isValidName('x'.repeat(41)))
  assert.ok(isValidName('x'.repeat(40)))
})

test('device mode: config says so, sync is disabled, nothing is stored', async () => {
  const { server, base, dataDir } = await start('device')
  assert.deepStrictEqual(await (await fetch(`${base}/api/config`)).json(), {
    historyMode: 'device',
  })
  assert.strictEqual((await post(base, { name: 'A', counts: {} })).status, 404)
  assert.ok(!fs.existsSync(path.join(dataDir, 'profiles')))
  assert.match(await (await fetch(`${base}/anything`)).text(), /<h1>hi/)
  server.closeAllConnections()
  server.close()
})

test('profile mode: names are case-insensitive and counts merge by max', async () => {
  const { server, base } = await start('profile')
  assert.strictEqual(
    (await (await fetch(`${base}/api/config`)).json()).historyMode,
    'profile'
  )
  let r = await (
    await post(base, {
      name: 'Sam & Alex',
      counts: { lion: 2, bear: 1 },
      stats: {},
    })
  ).json()
  assert.deepStrictEqual(r, {
    name: 'Sam & Alex',
    counts: { lion: 2, bear: 1 },
    stats: {},
  })

  // another device, different capitalization, lower lion, new wolf
  r = await (
    await post(base, { name: ' sam & ALEX', counts: { lion: 1, wolf: 3 } })
  ).json()
  assert.deepStrictEqual(r.counts, { lion: 2, bear: 1, wolf: 3 })
  assert.strictEqual(r.name, 'sam & ALEX') // latest capitalization wins

  // a different person is separate
  r = await (await post(base, { name: 'Sam', counts: {} })).json()
  assert.deepStrictEqual(r.counts, {})
  server.closeAllConnections()
  server.close()
})

test('profile mode keeps stats per mode, preferring the copy with more games', async () => {
  const { server, base } = await start('profile')
  const st = (games, wins) => ({
    winDistribution: [0, wins, 0, 0, 0, 0],
    gamesFailed: games - wins,
    currentStreak: 1,
    bestStreak: 2,
    totalGames: games,
    successRate: 50,
  })
  let r = await (
    await post(base, {
      name: 'Pat',
      counts: {},
      stats: { animals: st(4, 2), classic: st(1, 1) },
    })
  ).json()
  assert.strictEqual(r.stats.animals.totalGames, 4)
  assert.strictEqual(r.stats.classic.totalGames, 1)
  // an older copy from another device does not overwrite; a newer one does
  r = await (
    await post(base, {
      name: 'PAT',
      counts: {},
      stats: { animals: st(2, 1), classic: st(3, 3) },
    })
  ).json()
  assert.strictEqual(r.stats.animals.totalGames, 4)
  assert.strictEqual(r.stats.classic.totalGames, 3)
  // no stats sent: stored ones come back
  r = await (await post(base, { name: 'pat', counts: {} })).json()
  assert.strictEqual(r.stats.animals.totalGames, 4)
  // junk stats are ignored
  r = await (
    await post(base, {
      name: 'pat',
      counts: {},
      stats: { animals: { winDistribution: 'x' }, classic: 5 },
    })
  ).json()
  assert.strictEqual(r.stats.animals.totalGames, 4)
  server.closeAllConnections()
  server.close()
})

test('profile mode keeps Middling stats (10 guesses) and prefixed word history', async () => {
  const { server, base } = await start('profile')
  const mid = {
    winDistribution: [0, 0, 1, 0, 0, 0, 0, 0, 0, 2],
    gamesFailed: 1,
    currentStreak: 1,
    bestStreak: 2,
    totalGames: 4,
    successRate: 75,
  }
  const r = await (
    await post(base, {
      name: 'Mo',
      counts: { 'm:table': 1, 'h:backlog': 1, table: 2, 'x:bad': 3 },
      stats: { middling: mid },
    })
  ).json()
  assert.deepStrictEqual(r.counts, { 'm:table': 1, 'h:backlog': 1, table: 2 })
  assert.strictEqual(r.stats.middling.winDistribution.length, 10)
  assert.strictEqual(r.stats.middling.winDistribution[9], 2)
  server.closeAllConnections()
  server.close()
})

test('profile mode rejects bad input and survives hostile counts', async () => {
  const { server, base } = await start('profile')
  assert.strictEqual((await post(base, { name: '', counts: {} })).status, 400)
  assert.strictEqual((await post(base, { counts: {} })).status, 400)
  const bad = await post(base, {
    name: 'X',
    counts: { '../etc': 5, lion: -1, bear: 'x', wolf: 99999, __proto__: 3 },
  })
  assert.deepStrictEqual((await bad.json()).counts, { wolf: 1000 })
  const big = await fetch(`${base}/api/history/sync`, {
    method: 'POST',
    body: 'x'.repeat(600 * 1024),
  })
  assert.strictEqual(big.status, 413)
  server.closeAllConnections()
  server.close()
})

test('static files cannot escape the build directory', async () => {
  const { server, base } = await start('device')
  const res = await fetch(`${base}/..%2f..%2fetc%2fpasswd`)
  assert.ok(!(await res.text()).includes('root:'))
  server.closeAllConnections()
  server.close()
})

test('large text assets are gzipped when the client accepts it', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-data-'))
  const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-static-'))
  fs.writeFileSync(path.join(staticDir, 'index.html'), '<h1>hi</h1>')
  const js = 'const word = "dictionary";\n'.repeat(500)
  fs.writeFileSync(path.join(staticDir, 'app.js'), js)
  const server = createApp({ historyMode: 'device', dataDir, staticDir })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const res = await fetch(`${base}/app.js`)
    assert.strictEqual(res.headers.get('content-encoding'), 'gzip')
    assert.strictEqual(await res.text(), js)
    const gone = await fetch(`${base}/static/js/main.old.js`)
    assert.strictEqual(gone.status, 404)
    assert.strictEqual((await fetch(`${base}/some/page`)).status, 200)
    const small = await fetch(`${base}/`)
    assert.strictEqual(small.headers.get('content-encoding'), null)
    const plain = await fetch(`${base}/app.js`, {
      headers: { 'Accept-Encoding': 'identity' },
    })
    assert.strictEqual(plain.headers.get('content-encoding'), null)
    assert.strictEqual(await plain.text(), js)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('malformed requests get an error and the server stays up', async () => {
  const { server, base } = await start('device')
  const port = server.address().port
  const raw = (line) =>
    new Promise((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1')
      let text = ''
      socket.on('data', (d) => (text += d))
      socket.on('end', () => resolve(text))
      socket.on('error', reject)
      socket.write(`${line} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)
    })
  try {
    assert.match(await raw('GET //'), /^HTTP\/1.1 400/)
    assert.match(await raw('GET /%E0%A4%A'), /^HTTP\/1.1 400/)
    assert.match(await raw('GET /%00'), /^HTTP\/1.1 200/)
    assert.strictEqual((await fetch(`${base}/`)).status, 200)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('the page opens from the saved copy and revalidates cheaply', async () => {
  const { server, base } = await start('device')
  try {
    const res = await fetch(`${base}/`)
    assert.match(res.headers.get('cache-control'), /stale-while-revalidate/)
    const etag = res.headers.get('etag')
    assert.ok(etag)
    const again = await fetch(`${base}/`, {
      headers: { 'If-None-Match': etag },
    })
    assert.strictEqual(again.status, 304)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('a damaged profile is set aside, and an unreadable one is not replaced', async () => {
  const { server, base, dataDir } = await start('profile')
  const dir = path.join(dataDir, 'profiles')
  try {
    await post(base, { name: 'Ann', counts: { lion: 2 } })
    const [name] = fs.readdirSync(dir)
    fs.writeFileSync(path.join(dir, name), '{"counts": {"li')
    const res = await post(base, { name: 'Ann', counts: { wolf: 1 } })
    assert.deepStrictEqual((await res.json()).counts, { wolf: 1 })
    assert.ok(fs.readdirSync(dir).some((f) => f.includes('.damaged-')))

    fs.rmSync(path.join(dir, name))
    fs.mkdirSync(path.join(dir, name)) // reading it fails, but it exists
    const failed = await post(base, { name: 'Ann', counts: { bear: 1 } })
    assert.strictEqual(failed.status, 500)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('a history with thousands of words is kept whole', async () => {
  const { server, base } = await start('profile')
  const abc = 'abcdefghijklmnopqrstuvwxyz'
  const counts = {}
  for (let i = 0; i < 7000; i++) {
    counts[
      `m:word${abc[i % 26]}${abc[Math.floor(i / 26) % 26]}${
        abc[Math.floor(i / 676)]
      }`
    ] = 1
  }
  try {
    const res = await post(base, { name: 'Ann', counts })
    assert.strictEqual(res.status, 200)
    assert.strictEqual(Object.keys((await res.json()).counts).length, 7000)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
