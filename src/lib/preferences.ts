import { MAX_WORD_LENGTH, MIN_WORD_LENGTH } from '../constants/buckets'
import { ALL_CATEGORIES, Category } from '../constants/pools'
import { HistoryMode } from './api'
import { readStorage, writeStorage } from './localStorage'

// Settings kept on this device only.

export type ThemeMode = 'system' | 'light' | 'dark'

export const loadThemeMode = (): ThemeMode => {
  try {
    const mode = localStorage.getItem('themeMode')
    if (mode === 'system' || mode === 'light' || mode === 'dark') return mode
    // earlier builds stored an explicit 'dark' or 'light' under 'theme'
    const old = localStorage.getItem('theme')
    if (old === 'dark' || old === 'light') return old
  } catch (e) {
    // ignore
  }
  return 'system'
}

export const saveThemeMode = (mode: ThemeMode) => {
  try {
    localStorage.setItem('themeMode', mode)
  } catch (e) {
    // ignore
  }
}

// Which word categories are in play. Animals only until the player opts in.
export const DEFAULT_CATEGORIES: Category[] = ['animals']

export const loadCategories = (): Category[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem('categories') || 'null')
    if (Array.isArray(parsed)) {
      const valid = ALL_CATEGORIES.filter((c) => parsed.includes(c))
      if (valid.length > 0) return valid
    }
  } catch (e) {
    // ignore
  }
  return DEFAULT_CATEGORIES
}

export const saveCategories = (categories: Category[]) => {
  try {
    localStorage.setItem('categories', JSON.stringify(categories))
  } catch (e) {
    // ignore
  }
}

// Profile name as typed (capitalization kept). Empty when not set.
export const loadProfileName = (): string => {
  try {
    return localStorage.getItem('profileName') || ''
  } catch (e) {
    return ''
  }
}

export const saveProfileName = (name: string) => {
  try {
    if (name) localStorage.setItem('profileName', name)
    else localStorage.removeItem('profileName')
  } catch (e) {
    // ignore
  }
}

// How the server last said it keeps history, for when it can't be asked.
export const loadHistoryMode = (): HistoryMode =>
  readStorage('historyMode') === 'profile' ? 'profile' : 'device'

export const saveHistoryMode = (mode: HistoryMode) =>
  writeStorage('historyMode', mode)

// "Not now" on the first-run name prompt.
export const loadProfileSkipped = () => {
  try {
    return localStorage.getItem('profileSkipped') === '1'
  } catch (e) {
    return false
  }
}

export const saveProfileSkipped = (skipped: boolean) => {
  try {
    if (skipped) localStorage.setItem('profileSkipped', '1')
    else localStorage.removeItem('profileSkipped')
  } catch (e) {
    // ignore
  }
}

// How long the words can be (inclusive). Four to six unless changed.
export type LengthRange = { min: number; max: number }
export const DEFAULT_LENGTH_RANGE: LengthRange = { min: 4, max: 6 }

export const loadLengthRange = (): LengthRange => {
  try {
    const r = JSON.parse(localStorage.getItem('lengthRange') || 'null')
    if (
      r &&
      Number.isInteger(r.min) &&
      Number.isInteger(r.max) &&
      r.min >= MIN_WORD_LENGTH &&
      r.max <= MAX_WORD_LENGTH &&
      r.min <= r.max
    ) {
      return { min: r.min, max: r.max }
    }
  } catch (e) {
    // ignore
  }
  return DEFAULT_LENGTH_RANGE
}

export const saveLengthRange = (range: LengthRange) => {
  try {
    localStorage.setItem('lengthRange', JSON.stringify(range))
  } catch (e) {
    // ignore
  }
}

// Classic Wordle: the standard 5-letter list, no categories, no length range.
export const loadClassicMode = () => {
  try {
    return localStorage.getItem('classicMode') === '1'
  } catch (e) {
    return false
  }
}

export const saveClassicMode = (classic: boolean) => {
  try {
    if (classic) localStorage.setItem('classicMode', '1')
    else localStorage.removeItem('classicMode')
  } catch (e) {
    // ignore
  }
}
