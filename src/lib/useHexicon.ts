import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  GENIUS_INDEX,
  GuessProblem,
  Puzzle,
  checkWord,
  commonWords,
  historyKey,
  isPangram,
  lettersOf,
  pickPuzzle,
  rankIndex,
  scoreOf,
  shuffleOuter,
  totalPoints,
  wordPoints,
} from './hexicon'
import { History } from './history'

const KEY = 'hexiconState'
// bump when saved rounds from an older design must be discarded
const VERSION = 1
const MAX_TYPED = 20

type Saved = { puzzle: Puzzle; found: string[]; over: boolean }

const load = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (
      s &&
      s.v === VERSION &&
      typeof s.puzzle?.pangram === 'string' &&
      typeof s.puzzle?.center === 'string' &&
      Array.isArray(s.puzzle?.outer) &&
      s.puzzle.outer.length === 6 &&
      Array.isArray(s.found) &&
      s.found.every((w: unknown) => typeof w === 'string') &&
      typeof s.over === 'boolean'
    ) {
      return s as Saved
    }
  } catch (e) {
    // fall through
  }
  return null
}

export type HexiconResult = {
  pangram: string
  rank: number
  isWin: boolean
}

export type WordResult =
  | { problem: GuessProblem }
  | { points: number; pangram: boolean }

type Options = {
  getHistory: () => History
  onComplete: (result: HexiconResult) => void
}

// State and rules for one Hexicon round. The round is saved as it goes. It
// ends when every familiar word is found or when the player reveals the words.
export const useHexicon = ({ getHistory, onComplete }: Options) => {
  const [initial] = useState(() => {
    const saved = load()
    // an untouched puzzle may have been finished on another device since
    const stale =
      !!saved &&
      !saved.over &&
      saved.found.length === 0 &&
      !!getHistory().counts[historyKey(saved.puzzle.pangram)]
    return saved && !stale
      ? saved
      : {
          puzzle: pickPuzzle({ history: getHistory() }),
          found: [] as string[],
          over: false,
        }
  })
  const [puzzle, setPuzzle] = useState<Puzzle>(initial.puzzle)
  const [found, setFound] = useState<string[]>(initial.found)
  const [over, setOver] = useState(initial.over)
  const [typed, setTyped] = useState('')

  const common = useMemo(() => commonWords(puzzle), [puzzle])
  const total = useMemo(() => totalPoints(puzzle, common), [puzzle, common])
  const score = scoreOf(puzzle, found)
  const allFound = common.every((w) => found.includes(w))
  const rank = rankIndex(score, total, allFound)

  useEffect(() => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ v: VERSION, puzzle, found, over })
      )
    } catch (e) {
      // storage unavailable: the round lasts for this page load
    }
  }, [puzzle, found, over])

  const completeRef = useRef(onComplete)
  completeRef.current = onComplete

  const finish = useCallback(
    (finalRank: number) => {
      setOver(true)
      setTyped('')
      completeRef.current({
        pangram: puzzle.pangram,
        rank: finalRank,
        isWin: finalRank >= GENIUS_INDEX,
      })
    },
    [puzzle.pangram]
  )

  const type = useCallback(
    (letter: string) => {
      if (over) return
      setTyped((t) => (t.length < MAX_TYPED ? t + letter.toLowerCase() : t))
    },
    [over]
  )

  const backspace = useCallback(() => setTyped((t) => t.slice(0, -1)), [])

  const shuffle = useCallback(() => setPuzzle((p) => shuffleOuter(p)), [])

  // Submits the typed word.
  const enter = useCallback((): WordResult | undefined => {
    if (over || !typed) return undefined
    const { word, problem } = checkWord(typed, puzzle, found)
    if (problem) return { problem }
    const letters = lettersOf(puzzle)
    const next = [...found, word]
    setFound(next)
    setTyped('')
    const everyday = common.every((w) => next.includes(w))
    if (everyday) {
      finish(rankIndex(scoreOf(puzzle, next), total, true))
    }
    return {
      points: wordPoints(word, letters),
      pangram: isPangram(word, letters),
    }
  }, [over, typed, puzzle, found, total, common, finish])

  // Gives up: ends the round and shows every word.
  const reveal = useCallback(() => {
    if (!over) finish(rank)
  }, [over, finish, rank])

  const newGame = useCallback(() => {
    setPuzzle(pickPuzzle({ history: getHistory(), previous: puzzle.pangram }))
    setFound([])
    setOver(false)
    setTyped('')
  }, [getHistory, puzzle.pangram])

  // Before the first word nothing is lost by drawing again, but only do so if
  // this puzzle turns out to have been played.
  const avoidRepeat = useCallback(() => {
    if (over || found.length > 0 || typed) return
    if (getHistory().counts[historyKey(puzzle.pangram)]) newGame()
  }, [getHistory, over, found.length, typed, puzzle.pangram, newGame])

  return {
    puzzle,
    found,
    typed,
    over,
    common,
    score,
    total,
    rank,
    type,
    backspace,
    shuffle,
    enter,
    reveal,
    newGame,
    avoidRepeat,
  }
}
