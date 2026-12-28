import { dictionary } from '../constants/fullDictionary'
import { ANSWERS, STARTERS } from '../constants/middling'
import { countingDictionary } from '../constants/middlingDictionary'
import { History, weightFor } from './history'
import { secureRandom } from './random'

// Middling: find a secret word. Two words bracket it alphabetically, and every
// guess narrows the bracket. Distances are measured in a full dictionary
// (about 105,000 words: everything but the very obscure), guesses may be any
// word in the full dictionary (about 270,000), and secret words and starting
// words come from shorter lists of familiar words.

export const MIDDLING_MAX_GUESSES = 10
export const MIN_GUESS_LENGTH = 3
export const MAX_GUESS_LENGTH = 15

// The starting words are about this many dictionary words from the secret.
export const START_DISTANCE = 10000
// ...give or take this many (the starting words come from a shorter list).
export const START_TOLERANCE = 60

// Middling words are stored in the shared word history under this prefix so
// that playing "horse" here doesn't count against "horse" in Wordimals.
export const historyKey = (word: string) => `m:${word.toLowerCase()}`

const lowerBound = (words: string[], word: string) => {
  let lo = 0
  let hi = words.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (words[mid] < word) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Position of a word among the counted words. A valid guess that isn't one of
// the counted (fairly common) words takes the slot it would sort into.
export const positionOf = (word: string) =>
  lowerBound(countingDictionary(), word)

// Guesses may be any word in the full dictionary.
export const isDictionaryWord = (word: string) => {
  const words = dictionary()
  return words[lowerBound(words, word)] === word
}

// How many dictionary words apart two words are (adjacent words are 1 apart).
export const distance = (a: string, b: string) =>
  Math.abs(positionOf(a) - positionOf(b))

export type Clue = {
  guess: string
  // where the secret is relative to the guess
  direction: 'before' | 'after' | 'correct'
  distance: number
}

export const clueFor = (guess: string, answer: string): Clue => {
  if (guess === answer) return { guess, direction: 'correct', distance: 0 }
  return {
    guess,
    direction: answer < guess ? 'before' : 'after',
    distance: distance(guess, answer),
  }
}

export type GuessProblem = 'short' | 'long' | 'letters' | 'unknown' | 'repeat'

export const checkGuess = (
  raw: string,
  guessed: string[]
): { word: string; problem?: GuessProblem } => {
  const word = raw.trim().toLowerCase()
  if (word.length === 0) return { word, problem: 'short' }
  if (!/^[a-z]+$/.test(word)) return { word, problem: 'letters' }
  if (word.length < MIN_GUESS_LENGTH) return { word, problem: 'short' }
  if (word.length > MAX_GUESS_LENGTH) return { word, problem: 'long' }
  if (guessed.includes(word)) return { word, problem: 'repeat' }
  if (!isDictionaryWord(word)) return { word, problem: 'unknown' }
  return { word }
}

export type Puzzle = {
  answer: string
  // the two words shown at the start
  lower: string
  upper: string
}

// The tightest known bounds: the starting words, narrowed by each guess.
export const currentBounds = (puzzle: Puzzle, guesses: string[]) => {
  let lower = puzzle.lower
  let upper = puzzle.upper
  for (const g of guesses) {
    if (g < puzzle.answer && g > lower) lower = g
    if (g > puzzle.answer && g < upper) upper = g
  }
  return { lower, upper }
}

let starterPositions: number[] | null = null
const starters = () =>
  starterPositions || (starterPositions = STARTERS.map(positionOf))

// Starting words within tolerance of a dictionary position.
const startersNear = (target: number) => {
  const found: string[] = []
  starters().forEach((p, i) => {
    if (Math.abs(p - target) <= START_TOLERANCE) found.push(STARTERS[i])
  })
  return found
}

let eligible: string[] | null = null

// Answers that have a familiar starting word on both sides, about
// START_DISTANCE away. Words near either end of the alphabet don't.
export const eligibleAnswers = () => {
  if (eligible) return eligible
  const size = countingDictionary().length
  eligible = ANSWERS.filter((w) => {
    const p = positionOf(w)
    if (p < START_DISTANCE || p >= size - START_DISTANCE) return false
    return (
      startersNear(p - START_DISTANCE).length > 0 &&
      startersNear(p + START_DISTANCE).length > 0
    )
  })
  return eligible
}

const choose = <T>(items: T[], random: () => number) =>
  items[Math.floor(random() * items.length)]

export const makePuzzle = (answer: string, random = secureRandom): Puzzle => {
  const p = positionOf(answer)
  return {
    answer,
    lower: choose(startersNear(p - START_DISTANCE), random),
    upper: choose(startersNear(p + START_DISTANCE), random),
  }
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
  const words = eligibleAnswers().filter((w) => w !== previous)
  const weights = words.map((w) =>
    weightFor(history.counts[historyKey(w)] || 0)
  )
  let r = random() * weights.reduce((a, b) => a + b, 0)
  let chosen = words[words.length - 1]
  for (let i = 0; i < words.length; i++) {
    r -= weights[i]
    if (r < 0) {
      chosen = words[i]
      break
    }
  }
  return makePuzzle(chosen, random)
}

// Progress bar look for a bound that is `d` words from the secret: the bar
// fills and shifts from red to green roughly with the log of the distance
// (empty at the starting distance).
export const barLook = (d: number) => {
  const u = Math.min(1, Math.log(Math.max(d, 1)) / Math.log(START_DISTANCE))
  const fill = 1 - u * u
  const hue = 120 * Math.min(1, Math.max(0, (0.95 - u) / 0.465))
  return { fill, hue }
}
