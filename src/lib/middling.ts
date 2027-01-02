import { dictionary } from '../constants/fullDictionary'
import { ANSWERS, STARTERS } from '../constants/middling'
import { History, weightFor } from './history'
import { secureRandom } from './random'

// Middling: find a secret word. Two words bracket it alphabetically, and every
// guess narrows the bracket. Guesses and distances use the full dictionary
// (about 437,000 words); secret words and starting words come from shorter
// lists of familiar words.
//
// Words are spread very unevenly over the alphabet ("un" alone starts 20,000),
// so bisecting by letters can go badly wrong. Puzzles are therefore picked with
// a histogram of the dictionary by first two letters: the secret sits in or
// near the middle bin between the starting words, and never in a huge bin.

export const MIDDLING_MAX_GUESSES = 10
export const MIN_GUESS_LENGTH = 3
export const MAX_GUESS_LENGTH = 15

// The starting words are about this many dictionary words from the secret.
export const START_DISTANCE = 10000
// ...give or take this many (the starting words come from a shorter list).
export const START_TOLERANCE = 200
// A two-letter bin counts as a step between words once it holds this many;
// rarer ones ("aa", "sg") are not something a player would think of.
export const MIN_BIN = 87
// No secrets from a bin bigger than half the starting window.
export const MAX_ANSWER_BIN = START_DISTANCE
// How far from the middle bin a secret may be, as a share of the bins between
// the starting words (always at least one bin).
export const CENTER_SHARE = 0.15

// Middling words are stored in the shared word history under this prefix so
// that playing "horse" here doesn't count against "horse" in Wordimals.
export const historyKey = (word: string) => `m:${word.toLowerCase()}`

const lowerBound = <T extends string | number>(words: T[], word: T) => {
  let lo = 0
  let hi = words.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (words[mid] < word) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Position of a word in the dictionary.
export const positionOf = (word: string) => lowerBound(dictionary(), word)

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

let histogram: Map<string, number> | null = null
let bins: string[] = []

// Dictionary words per first two letters.
export const binCounts = () => {
  if (histogram) return histogram
  const abc = 'abcdefghijklmnopqrstuvwxyz'.split('')
  const prefixes: string[] = []
  abc.forEach((a) => abc.forEach((b) => prefixes.push(a + b)))
  const starts = prefixes.map(positionOf)
  const counts = new Map<string, number>()
  prefixes.forEach((p, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : dictionary().length
    if (end > starts[i]) counts.set(p, end - starts[i])
  })
  bins = prefixes.filter((p) => (counts.get(p) || 0) >= MIN_BIN)
  histogram = counts
  return counts
}

const binOf = (word: string) => {
  binCounts()
  return lowerBound(bins, word.slice(0, 2))
}

// Is the answer in or near the middle bin between the two starting words?
export const isCentered = ({ answer, lower, upper }: Puzzle) => {
  const lo = binOf(lower)
  const hi = binOf(upper)
  const off = Math.abs(binOf(answer) - (lo + hi) / 2)
  return off <= Math.max(1, CENTER_SHARE * (hi - lo + 1))
}

let starterPositions: number[] | null = null
const starters = () =>
  starterPositions || (starterPositions = STARTERS.map(positionOf))

// Starting words within tolerance of a dictionary position. Both lists are in
// alphabetical order, so find the first one and read on from there.
const startersNear = (target: number) => {
  const positions = starters()
  const found: string[] = []
  let i = lowerBound(positions, target - START_TOLERANCE)
  for (; i < positions.length; i++) {
    if (positions[i] > target + START_TOLERANCE) break
    found.push(STARTERS[i])
  }
  return found
}

// Every pair of starting words that suits this answer.
const puzzlesFor = (answer: string): Puzzle[] => {
  if ((binCounts().get(answer.slice(0, 2)) || 0) > MAX_ANSWER_BIN) return []
  const p = positionOf(answer)
  const uppers = startersNear(p + START_DISTANCE)
  const out: Puzzle[] = []
  startersNear(p - START_DISTANCE).forEach((lower) =>
    uppers.forEach((upper) => {
      const puzzle = { answer, lower, upper }
      if (isCentered(puzzle)) out.push(puzzle)
    })
  )
  return out
}

let eligible: string[] | null = null

// Answers with at least one suitable pair of starting words. Words near either
// end of the alphabet have none.
export const eligibleAnswers = () =>
  eligible || (eligible = ANSWERS.filter((w) => puzzlesFor(w).length > 0))

const choose = <T>(items: T[], random: () => number) =>
  items[Math.floor(random() * items.length)] || items[0]

export const makePuzzle = (answer: string, random = secureRandom): Puzzle =>
  choose(puzzlesFor(answer), random)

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
// fills, and its color goes from red through yellow to green, roughly with the
// log of the distance (empty and red at the starting distance). `heat` is how
// far along those colors it is, 0 to 1, with 0.5 pure yellow.
export const barLook = (d: number) => {
  const u = Math.min(1, Math.log(Math.max(d, 1)) / Math.log(START_DISTANCE))
  const fill = 1 - u * u
  const heat = Math.min(1, Math.max(0, (0.95 - u) / 0.465))
  return { fill, heat }
}
