// Talks to the Wordimals server, if there is one. The static site (dev server,
// plain nginx) has no /api, in which case history stays on this device.
// A host page can swap the whole thing out via window.__WORDIMALS_API__
// (the hosted demo does this so it can keep profiles without a server).
import { GameStats, StatsMode } from './localStorage'

export type HistoryMode = 'device' | 'profile'

export type SyncResult = {
  name: string
  counts: Record<string, number>
  // per-mode stats; may be absent from an older server
  stats?: Partial<Record<StatsMode, GameStats>>
}

export type Api = {
  getConfig: () => Promise<{ historyMode: HistoryMode }>
  // Merge these counts into the named profile (larger count per word wins)
  // and return the merged result plus the name as first typed/last updated.
  syncHistory: (
    name: string,
    counts: Record<string, number>,
    stats?: SyncResult['stats']
  ) => Promise<SyncResult>
}

const TIMEOUT_MS = 8000

// A phone leaving Wi-Fi can leave a request hanging forever, so give up.
const request = async (url: string, init: RequestInit) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    const body = res.ok ? await res.json().catch(() => null) : null
    return { ok: res.ok && !!body, status: res.status, body }
  } finally {
    clearTimeout(timer)
  }
}

const httpApi: Api = {
  async getConfig() {
    // rejects when the server can't be reached or is in trouble; a plain
    // static site answers, just not with a config
    const res = await request('/api/config', { cache: 'no-store' })
    if (res.status >= 500) throw new Error(`config failed: ${res.status}`)
    return {
      historyMode: res.body?.historyMode === 'profile' ? 'profile' : 'device',
    }
  },
  async syncHistory(name, counts, stats) {
    const res = await request('/api/history/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, counts, stats }),
    })
    if (!res.ok) throw new Error(`sync failed: ${res.status}`)
    return res.body as SyncResult
  },
}

export const getApi = (): Api =>
  (window as unknown as { __WORDIMALS_API__?: Api }).__WORDIMALS_API__ ||
  httpApi
