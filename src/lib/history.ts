// What has been finished before, kept as one completion count per word.
// Counts only grow, so two copies (say, two devices) merge by taking the
// larger count for each word.

export type History = { counts: Record<string, number> }

const countsKey = 'playedCounts'
const legacyKey = 'playedWords' // earlier builds: a plain list of finished words

// Each completion makes a word this much less likely to come up again.
// 1 completion: 20%, 2: 4%, 3: 0.8% of a fresh word's chance.
export const DECAY = 0.2

export const weightFor = (count: number) => Math.pow(DECAY, count)

export const emptyHistory = (): History => ({ counts: {} })

const clean = (value: unknown): History => {
  const counts: Record<string, number> = {}
  const raw = (value as History | null)?.counts
  if (raw && typeof raw === 'object') {
    for (const [word, n] of Object.entries(raw)) {
      if (/^([mh]:)?[a-z]{2,12}$/.test(word) && Number.isFinite(n) && n > 0) {
        counts[word] = Math.floor(n)
      }
    }
  }
  return { counts }
}

export const loadHistory = (): History => {
  try {
    const stored = localStorage.getItem(countsKey)
    if (stored) {
      return clean(JSON.parse(stored))
    }
    const legacy = JSON.parse(localStorage.getItem(legacyKey) || '[]')
    if (Array.isArray(legacy)) {
      const counts: Record<string, number> = {}
      legacy.forEach((w) => {
        if (typeof w === 'string') counts[w] = 1
      })
      return clean({ counts })
    }
  } catch (e) {
    // fall through to an empty history
  }
  return emptyHistory()
}

export const saveHistory = (history: History) => {
  try {
    localStorage.setItem(countsKey, JSON.stringify(history))
  } catch (e) {
    // storage unavailable: history lasts for this page load only
  }
}

export const recordCompletion = (history: History, word: string): History => {
  const key = word.toLowerCase()
  return {
    counts: { ...history.counts, [key]: (history.counts[key] || 0) + 1 },
  }
}

export const mergeHistories = (a: History, b: History): History => {
  const counts: Record<string, number> = { ...a.counts }
  for (const [word, n] of Object.entries(b.counts)) {
    counts[word] = Math.max(counts[word] || 0, n)
  }
  return { counts }
}

export const sameHistory = (a: History, b: History) => {
  const keys = new Set([...Object.keys(a.counts), ...Object.keys(b.counts)])
  return Array.from(keys).every(
    (k) => (a.counts[k] || 0) === (b.counts[k] || 0)
  )
}
