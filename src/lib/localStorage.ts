// Storage can be full or blocked. The game then goes on without saving.
export const readStorage = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch (e) {
    return null
  }
}

export const writeStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch (e) {
    // nothing to be done
  }
}

const gameStateKey = 'gameState'
const highContrastKey = 'highContrast'

export type StoredGameState = {
  guesses: string[]
  solution: string
  // true for a Classic Wordle round (absent in older saves = false)
  classic?: boolean
}

export const saveGameStateToLocalStorage = (gameState: StoredGameState) => {
  writeStorage(gameStateKey, JSON.stringify(gameState))
}

export const loadGameStateFromLocalStorage = () => {
  const state = readStorage(gameStateKey)
  if (!state) {
    return null
  }
  try {
    return JSON.parse(state) as StoredGameState
  } catch (e) {
    return null
  }
}

export type StatsMode = 'animals' | 'classic' | 'middling' | 'hexicon'
const gameStatKey = (mode: StatsMode) =>
  mode === 'classic'
    ? 'gameStatsClassic'
    : mode === 'middling'
    ? 'gameStatsMiddling'
    : mode === 'hexicon'
    ? 'gameStatsHexicon'
    : 'gameStats'

export type GameStats = {
  winDistribution: number[]
  gamesFailed: number
  currentStreak: number
  bestStreak: number
  totalGames: number
  successRate: number
}

export const saveStatsToLocalStorage = (
  gameStats: GameStats,
  mode: StatsMode = 'animals'
) => {
  writeStorage(gameStatKey(mode), JSON.stringify(gameStats))
}

export const loadStatsFromLocalStorage = (mode: StatsMode = 'animals') => {
  try {
    const stats = localStorage.getItem(gameStatKey(mode))
    return stats ? (JSON.parse(stats) as GameStats) : null
  } catch (e) {
    return null
  }
}

export const setStoredIsHighContrastMode = (isHighContrast: boolean) => {
  if (isHighContrast) {
    writeStorage(highContrastKey, '1')
  } else {
    writeStorage(highContrastKey, '')
  }
}

export const getStoredIsHighContrastMode = () => {
  return readStorage(highContrastKey) === '1'
}
