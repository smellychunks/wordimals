import { default as GraphemeSplitter } from 'grapheme-splitter'

import { MAX_WORD_LENGTH, MIN_WORD_LENGTH } from '../constants/buckets'
import {
  CLASSIC_ANSWERS,
  CLASSIC_GUESSES,
  CLASSIC_WORD_LENGTH,
} from '../constants/classic'
import { DICTIONARY } from '../constants/dictionary'
import {
  ALL_CATEGORIES,
  Category,
  POOLS,
  SUPPORTED_LENGTHS,
  wordsFor,
} from '../constants/pools'
import { NOT_CONTAINED_MESSAGE, WRONG_SPOT_MESSAGE } from '../constants/strings'
import { History, weightFor } from './history'
import { secureRandom } from './random'
import { getGuessStatuses } from './statuses'

// Any English word of a supported length is an acceptable guess, and so is
// every answer word from any category. Classic Wordle games only accept the
// standard word list.
export const isWordInWordList = (word: string, classic = false) => {
  const lower = localeAwareLowerCase(word)
  if (classic) return CLASSIC_GUESSES.has(lower)
  const length = unicodeLength(lower)
  return (
    !!DICTIONARY[length]?.has(lower) ||
    ALL_CATEGORIES.some((c) => !!POOLS[c][length]?.includes(lower))
  )
}

export const isWinningWord = (word: string, solution: string) => {
  return solution === word
}

// True when the word could have been picked as an answer in the given mode.
export const isValidSolution = (word: string, classic = false) => {
  const lower = localeAwareLowerCase(word)
  if (classic) return CLASSIC_ANSWERS.includes(lower)
  const length = unicodeLength(lower)
  return ALL_CATEGORIES.some((c) => !!POOLS[c][length]?.includes(lower))
}

// Draw one item with chance proportional to its weight.
const weightedPick = <T>(
  items: T[],
  weights: number[],
  random: () => number
) => {
  const total = weights.reduce((a, b) => a + b, 0)
  if (total <= 0) {
    return items[Math.floor(random() * items.length)]
  }
  let r = random() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r < 0) return items[i]
  }
  return items[items.length - 1]
}

type PickOptions = {
  categories: Category[]
  // inclusive range of word lengths to draw from
  lengths?: { min: number; max: number }
  classic?: boolean
  history: History
  previous?: string
  random?: () => number
}

// Pick a length, then a word of that length. Every word's chance shrinks each
// time it has been finished (see weightFor), and a length whose words have
// mostly been played is chosen less often. The previous word is never repeated.
// If the chosen categories have no word in the chosen lengths, the range is
// ignored rather than leaving nothing to play.
export const pickNewSolution = ({
  categories,
  lengths = { min: MIN_WORD_LENGTH, max: MAX_WORD_LENGTH },
  classic = false,
  history,
  previous,
  random = secureRandom,
}: PickOptions) => {
  const prev = previous ? localeAwareLowerCase(previous) : undefined
  const build = (wanted: number[]) =>
    wanted
      .map((length) => {
        const pool = classic
          ? length === CLASSIC_WORD_LENGTH
            ? CLASSIC_ANSWERS
            : []
          : wordsFor(categories, length)
        const words = Array.from(new Set(pool)).filter((w) => w !== prev)
        const weights = words.map((w) => weightFor(history.counts[w] || 0))
        return { length, words, weights }
      })
      .filter((c) => c.words.length > 0)

  const inRange = SUPPORTED_LENGTHS.filter(
    (n) => n >= lengths.min && n <= lengths.max
  )
  let candidates = build(inRange)
  if (candidates.length === 0) candidates = build(SUPPORTED_LENGTHS)

  const lengthWeights = candidates.map(
    (c) => c.weights.reduce((a, b) => a + b, 0) / c.words.length
  )
  const chosen = weightedPick(candidates, lengthWeights, random)
  return localeAwareUpperCase(
    weightedPick(chosen.words, chosen.weights, random)
  )
}

// build a set of previously revealed letters - present and correct
// guess must use correct letters in that space and any other revealed letters
// also check if all revealed instances of a letter are used (i.e. two C's)
export const findFirstUnusedReveal = (
  word: string,
  guesses: string[],
  solution: string
) => {
  if (guesses.length === 0) {
    return false
  }

  const lettersLeftArray = new Array<string>()
  const guess = guesses[guesses.length - 1]
  const statuses = getGuessStatuses(solution, guess)
  const splitWord = unicodeSplit(word)
  const splitGuess = unicodeSplit(guess)

  for (let i = 0; i < splitGuess.length; i++) {
    if (statuses[i] === 'correct' || statuses[i] === 'present') {
      lettersLeftArray.push(splitGuess[i])
    }
    if (statuses[i] === 'correct' && splitWord[i] !== splitGuess[i]) {
      return WRONG_SPOT_MESSAGE(splitGuess[i], i + 1)
    }
  }

  // check for the first unused letter, taking duplicate letters
  // into account - see issue #198
  let n
  for (const letter of splitWord) {
    n = lettersLeftArray.indexOf(letter)
    if (n !== -1) {
      lettersLeftArray.splice(n, 1)
    }
  }

  if (lettersLeftArray.length > 0) {
    return NOT_CONTAINED_MESSAGE(lettersLeftArray[0])
  }
  return false
}

export const unicodeSplit = (word: string) => {
  return new GraphemeSplitter().splitGraphemes(word)
}

export const unicodeLength = (word: string) => {
  return unicodeSplit(word).length
}

export const localeAwareLowerCase = (text: string) => {
  return process.env.REACT_APP_LOCALE_STRING
    ? text.toLocaleLowerCase(process.env.REACT_APP_LOCALE_STRING)
    : text.toLowerCase()
}

export const localeAwareUpperCase = (text: string) => {
  return process.env.REACT_APP_LOCALE_STRING
    ? text.toLocaleUpperCase(process.env.REACT_APP_LOCALE_STRING)
    : text.toUpperCase()
}
