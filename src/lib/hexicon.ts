import { coreDictionary } from '../constants/fullDictionary'
import { hexCommon } from '../constants/hexicon'
import { STARTERS } from '../constants/middling'
import { History, weightFor } from './history'
import { secureRandom } from './random'

// Hexicon: seven letters on a honeycomb, one in the centre. Make words of 4+
// letters that use the centre letter. Letters can repeat. A pangram uses all
// seven. Any word in the full dictionary is accepted and scores; ranks are
// measured against the points available from a list of familiar words so the
// top ranks stay reachable.

export const MIN_WORD_LENGTH = 4

export type Rank = { name: string; percent: number }

// Same ladder as the game this is inspired by.
export const RANKS: Rank[] = [
  { name: 'Beginner', percent: 0 },
  { name: 'Good Start', percent: 2 },
  { name: 'Moving Up', percent: 5 },
  { name: 'Good', percent: 8 },
  { name: 'Solid', percent: 15 },
  { name: 'Nice', percent: 25 },
  { name: 'Great', percent: 40 },
  { name: 'Amazing', percent: 50 },
  { name: 'Genius', percent: 70 },
  { name: 'Queen Bee', percent: 100 },
]
export const GENIUS_INDEX = 8
export const QUEEN_INDEX = 9

// Hexicon words are stored in the shared word history under this prefix, keyed
// by the pangram, so each game's counts stay separate.
export const historyKey = (pangram: string) => `h:${pangram.toLowerCase()}`

export type Puzzle = {
  pangram: string
  center: string
  // the six outer letters in their current (shuffled) order
  outer: string[]
}

export const lettersOf = (p: Puzzle) => [p.center, ...p.outer]

export const isPangram = (word: string, letters: string[]) =>
  letters.every((l) => word.includes(l))

// 4-letter words score 1; longer words score their length; pangrams get +7.
export const wordPoints = (word: string, letters: string[]) =>
  (word.length === MIN_WORD_LENGTH ? 1 : word.length) +
  (isPangram(word, letters) ? 7 : 0)

const fits = (word: string, letters: string[], center: string) => {
  if (word.length < MIN_WORD_LENGTH || !word.includes(center)) return false
  for (let i = 0; i < word.length; i++) {
    if (!letters.includes(word[i])) return false
  }
  return true
}

// Familiar words that fit the puzzle: they set the rank thresholds.
export const commonWords = (p: Puzzle) => {
  const letters = lettersOf(p)
  return hexCommon().filter((w) => fits(w, letters, p.center))
}

export const totalPoints = (p: Puzzle, words = commonWords(p)) => {
  const letters = lettersOf(p)
  return words.reduce((sum, w) => sum + wordPoints(w, letters), 0)
}

export type GuessProblem = 'short' | 'letters' | 'center' | 'unknown' | 'repeat'

const isDictionaryWord = (word: string) => {
  const words = coreDictionary()
  let lo = 0
  let hi = words.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (words[mid] < word) lo = mid + 1
    else hi = mid
  }
  return words[lo] === word
}

export const checkWord = (
  raw: string,
  p: Puzzle,
  found: string[]
): { word: string; problem?: GuessProblem } => {
  const word = raw.trim().toLowerCase()
  const letters = lettersOf(p)
  if (word.length < MIN_WORD_LENGTH) return { word, problem: 'short' }
  if (!word.split('').every((ch) => letters.includes(ch)))
    return { word, problem: 'letters' }
  if (!word.includes(p.center)) return { word, problem: 'center' }
  if (found.includes(word)) return { word, problem: 'repeat' }
  if (!isDictionaryWord(word)) return { word, problem: 'unknown' }
  return { word }
}

// Every accepted word scores, rare or not. Ranks are measured against the
// everyday words' total, so rare finds give a boost toward the top ranks.
export const scoreOf = (p: Puzzle, found: string[]) => {
  const letters = lettersOf(p)
  return found.reduce((sum, w) => sum + wordPoints(w, letters), 0)
}

// Index into RANKS. Queen Bee means every familiar word was found.
export const rankIndex = (score: number, total: number, allFound: boolean) => {
  if (allFound) return QUEEN_INDEX
  let index = 0
  for (let i = 0; i < QUEEN_INDEX; i++) {
    if (score >= Math.ceil((RANKS[i].percent / 100) * total)) index = i
  }
  return index
}

let pangramCandidates: string[] | null = null

// Very familiar words (the same list Middling uses for starting words) with
// exactly seven different letters, so the pangram is never obscure. No S, so
// plurals and verb endings don't flood the list.
const candidates = () => {
  if (pangramCandidates) return pangramCandidates
  const familiar = new Set(STARTERS)
  pangramCandidates = hexCommon().filter(
    (w) =>
      familiar.has(w) &&
      w.length >= 7 &&
      w.length <= 10 &&
      !w.includes('s') &&
      new Set(w.split('')).size === 7
  )
  return pangramCandidates
}

// Puzzle size limits: enough words to be fun, not so many it's a slog.
const MIN_COMMON_WORDS = 18
const MAX_COMMON_WORDS = 70

const shuffle = <T>(items: T[], random: () => number) => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export const shuffleOuter = (p: Puzzle, random = secureRandom): Puzzle => ({
  ...p,
  outer: shuffle(p.outer, random),
})

export const makePuzzle = (
  pangram: string,
  center: string,
  random = secureRandom
): Puzzle => {
  const outer = Array.from(new Set(pangram.split(''))).filter(
    (l) => l !== center
  )
  return { pangram, center, outer: shuffle(outer, random) }
}

const sizeOk = (p: Puzzle) => {
  const n = commonWords(p).length
  return n >= MIN_COMMON_WORDS && n <= MAX_COMMON_WORDS
}

export const pickPuzzle = ({
  history,
  previous,
  random = secureRandom,
}: {
  history: History
  previous?: string
  random?: () => number
}): Puzzle => {
  let pool = candidates().filter((w) => w !== previous)
  for (let tries = 0; tries < 200; tries++) {
    const weights = pool.map((w) =>
      weightFor(history.counts[historyKey(w)] || 0)
    )
    let r = random() * weights.reduce((a, b) => a + b, 0)
    let chosen = pool[pool.length - 1]
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]
      if (r < 0) {
        chosen = pool[i]
        break
      }
    }
    const letters = Array.from(new Set(chosen.split('')))
    for (const center of shuffle(letters, random)) {
      const p = makePuzzle(chosen, center, random)
      if (sizeOk(p)) return p
    }
    // no centre makes a good puzzle from this pangram: don't try it again
    pool = pool.filter((w) => w !== chosen)
  }
  return makePuzzle(candidates()[0], candidates()[0][0], random)
}
