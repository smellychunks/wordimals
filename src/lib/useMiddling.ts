import { useCallback, useEffect, useRef, useState } from 'react'

import { History } from './history'
import {
  GuessProblem,
  MAX_GUESS_LENGTH,
  MIDDLING_MAX_GUESSES,
  Puzzle,
  checkGuess,
  historyKey,
  pickPuzzle,
} from './middling'

const KEY = 'middlingState'
// bump when puzzles from an older design must be discarded
const VERSION = 3

type Saved = { puzzle: Puzzle; guesses: string[] }

const load = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (
      s &&
      s.v === VERSION &&
      typeof s.puzzle?.answer === 'string' &&
      typeof s.puzzle?.lower === 'string' &&
      typeof s.puzzle?.upper === 'string' &&
      Array.isArray(s.guesses) &&
      s.guesses.every((g: unknown) => typeof g === 'string')
    ) {
      return s as Saved
    }
  } catch (e) {
    // fall through
  }
  return null
}

export type MiddlingResult = {
  won: boolean
  answer: string
  wrongGuesses: number
}

type Options = {
  getHistory: () => History
  onComplete: (result: MiddlingResult) => void
}

// State and rules for one Middling round. The round is saved as it goes.
export const useMiddling = ({ getHistory, onComplete }: Options) => {
  const [initial] = useState(() => {
    const saved = load()
    // an untouched puzzle may have been finished on another device since
    const stale =
      !!saved &&
      saved.guesses.length === 0 &&
      !!getHistory().counts[historyKey(saved.puzzle.answer)]
    return saved && !stale
      ? saved
      : { puzzle: pickPuzzle({ history: getHistory() }), guesses: [] }
  })
  const [puzzle, setPuzzle] = useState<Puzzle>(initial.puzzle)
  const [guesses, setGuesses] = useState<string[]>(initial.guesses)
  // letters typed so far on the on-screen (or physical) keyboard
  const [typed, setTyped] = useState('')

  const isWon = guesses.includes(puzzle.answer)
  const isLost = !isWon && guesses.length >= MIDDLING_MAX_GUESSES
  const isOver = isWon || isLost

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: VERSION, puzzle, guesses }))
    } catch (e) {
      // storage unavailable: the round lasts for this page load
    }
  }, [puzzle, guesses])

  const completeRef = useRef(onComplete)
  completeRef.current = onComplete

  const type = useCallback(
    (letter: string) => {
      if (isOver) return
      setTyped((t) =>
        t.length < MAX_GUESS_LENGTH ? t + letter.toLowerCase() : t
      )
    },
    [isOver]
  )

  const backspace = useCallback(() => setTyped((t) => t.slice(0, -1)), [])

  // Submits the typed word. Returns a problem if it was refused.
  const enter = useCallback((): GuessProblem | undefined => {
    if (isOver) return undefined
    const { word, problem } = checkGuess(typed, guesses)
    if (problem) return problem
    const next = [...guesses, word]
    setGuesses(next)
    setTyped('')
    const won = word === puzzle.answer
    if (won || next.length >= MIDDLING_MAX_GUESSES) {
      completeRef.current({
        won,
        answer: puzzle.answer,
        // wrong guesses before the end (the stats histogram's column)
        wrongGuesses: won ? next.length - 1 : MIDDLING_MAX_GUESSES,
      })
    }
    return undefined
  }, [typed, guesses, isOver, puzzle.answer])

  const newGame = useCallback(() => {
    setPuzzle(pickPuzzle({ history: getHistory(), previous: puzzle.answer }))
    setGuesses([])
    setTyped('')
  }, [getHistory, puzzle.answer])

  // Before the first guess nothing is lost by drawing again, but only do so if
  // the word turns out to have been played: a puzzle changing under the
  // player's eyes is confusing, and drawing one takes a moment.
  const avoidRepeat = useCallback(() => {
    if (guesses.length > 0 || typed) return
    const played = getHistory().counts[historyKey(puzzle.answer)]
    if (played) newGame()
  }, [getHistory, guesses.length, typed, puzzle.answer, newGame])

  return {
    puzzle,
    guesses,
    typed,
    isWon,
    isLost,
    isOver,
    type,
    backspace,
    enter,
    newGame,
    avoidRepeat,
  }
}
