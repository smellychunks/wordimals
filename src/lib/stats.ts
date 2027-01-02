import { GUESSES_FOR_MODE } from '../constants/settings'
import { GENIUS_INDEX } from './hexiconRanks'
import {
  GameStats,
  StatsMode,
  loadStatsFromLocalStorage,
  saveStatsToLocalStorage,
} from './localStorage'

// In stats array elements 0-5 are successes in 1-6 trys

export const addStatsForCompletedGame = (
  gameStats: GameStats,
  count: number,
  mode: StatsMode = 'animals'
) => {
  // Count is number of incorrect guesses before end.
  const stats = {
    ...gameStats,
    winDistribution: [...gameStats.winDistribution],
  }

  stats.totalGames += 1

  // Hexicon: count is the final rank (0-9), and Genius or better is a win.
  // Every round is recorded in the distribution, so it shows where rounds end.
  const failed =
    mode === 'hexicon' ? count < GENIUS_INDEX : count >= GUESSES_FOR_MODE[mode]
  if (failed && mode === 'hexicon') {
    stats.winDistribution[count] += 1
  }

  if (failed) {
    // A fail situation
    stats.currentStreak = 0
    stats.gamesFailed += 1
  } else {
    stats.winDistribution[count] += 1
    stats.currentStreak += 1

    if (stats.bestStreak < stats.currentStreak) {
      stats.bestStreak = stats.currentStreak
    }
  }

  stats.successRate = getSuccessRate(stats)

  saveStatsToLocalStorage(stats, mode)
  return stats
}

export const defaultStatsFor = (mode: StatsMode): GameStats => ({
  winDistribution: Array.from(new Array(GUESSES_FOR_MODE[mode]), () => 0),
  gamesFailed: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalGames: 0,
  successRate: 0,
})

export const defaultStats = defaultStatsFor('animals')

export const loadStats = (mode: StatsMode = 'animals') => {
  // damaged stats would otherwise crash the app on every launch
  return cleanStats(loadStatsFromLocalStorage(mode), mode)
}

export type AllStats = Record<StatsMode, GameStats>

export const loadAllStats = (): AllStats => ({
  animals: loadStats('animals'),
  classic: loadStats('classic'),
  middling: loadStats('middling'),
  hexicon: loadStats('hexicon'),
})

export const saveAllStats = (all: AllStats) => {
  saveStatsToLocalStorage(all.animals, 'animals')
  saveStatsToLocalStorage(all.classic, 'classic')
  saveStatsToLocalStorage(all.middling, 'middling')
  saveStatsToLocalStorage(all.hexicon, 'hexicon')
}

// Stats can't be merged exactly (they are totals, not a log of games), so when
// two copies disagree the one that has seen more games wins.
export const mergeStats = (a: GameStats, b: GameStats) =>
  b.totalGames > a.totalGames ? b : a

export const mergeAllStats = (a: AllStats, b: AllStats): AllStats => ({
  animals: mergeStats(a.animals, b.animals),
  classic: mergeStats(a.classic, b.classic),
  middling: mergeStats(a.middling, b.middling),
  hexicon: mergeStats(a.hexicon, b.hexicon),
})

// Accept only well-formed stats from outside (server, storage).
export const cleanStats = (
  value: unknown,
  mode: StatsMode = 'animals'
): GameStats => {
  const v = value as Partial<GameStats> | null
  const num = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
  if (!v || !Array.isArray(v.winDistribution)) return defaultStatsFor(mode)
  return {
    winDistribution: Array.from({ length: GUESSES_FOR_MODE[mode] }, (_, i) =>
      num(v.winDistribution![i])
    ),
    gamesFailed: num(v.gamesFailed),
    currentStreak: num(v.currentStreak),
    bestStreak: num(v.bestStreak),
    totalGames: num(v.totalGames),
    successRate: Math.min(100, num(v.successRate)),
  }
}

const getSuccessRate = (gameStats: GameStats) => {
  const { totalGames, gamesFailed } = gameStats

  return Math.round(
    (100 * (totalGames - gamesFailed)) / Math.max(totalGames, 1)
  )
}
