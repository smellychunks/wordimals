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

const httpApi: Api = {
  async getConfig() {
    try {
      const res = await fetch('/api/config', { cache: 'no-store' })
      if (!res.ok) return { historyMode: 'device' }
      const body = await res.json()
      return {
        historyMode: body.historyMode === 'profile' ? 'profile' : 'device',
      }
    } catch (e) {
      return { historyMode: 'device' }
    }
  },
  async syncHistory(name, counts, stats) {
    const res = await fetch('/api/history/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, counts, stats }),
    })
    if (!res.ok) throw new Error(`sync failed: ${res.status}`)
    return (await res.json()) as SyncResult
  },
}

export const getApi = (): Api =>
  (window as unknown as { __WORDIMALS_API__?: Api }).__WORDIMALS_API__ ||
  httpApi
