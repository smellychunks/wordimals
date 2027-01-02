import classnames from 'classnames'
import { useEffect, useRef, useState } from 'react'

import {
  MIDDLING_MAX_GUESSES,
  Puzzle,
  START_DISTANCE,
  barLook,
  clueFor,
  currentBounds,
  distance,
} from '../../lib/middling'
import { PlayAgainButton } from '../PlayAgainButton'

type Props = {
  puzzle: Puzzle
  guesses: string[]
  typed: string
  isWon: boolean
  isLost: boolean
  onPlayAgain: () => void
}

const textShadow = {
  textShadow: '0 1px 2px rgba(0,0,0,0.7), 0 0 3px rgba(0,0,0,0.45)',
}

// Slides the red-yellow-green strip behind a bar (.bar-fill in index.css), so
// the color always passes through yellow. Fading red straight to green would
// mix them into brown.
const heatStyle = (heat: number) => ({ backgroundPositionX: `${heat * 100}%` })

const ANIMATION_MS = 1800

// A number that counts to its new value instead of snapping to it. It starts
// from 0 when first shown (like the bar). Tests and reduced-motion skip it.
const CountingNumber = ({ value }: { value: number }) => {
  const skip =
    process.env.NODE_ENV === 'test' ||
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [shown, setShown] = useState(skip ? value : 0)
  const from = useRef(skip ? value : 0)
  useEffect(() => {
    if (skip) {
      setShown(value)
      return
    }
    const start = performance.now()
    const begin = from.current
    let id = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / ANIMATION_MS)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = Math.round(begin + (value - begin) * eased)
      from.current = current
      setShown(current)
      if (t < 1) id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [value, skip])
  return <>{shown.toLocaleString()}</>
}

// One bracket: the closest known word on one side of the secret word. The
// fill grows and goes from red through yellow to green as the word gets closer, and
// animates whenever the word changes (and when the round starts).
const Bar = ({
  testId,
  word,
  gap,
  label,
  slide = 0,
  won = false,
}: {
  testId: string
  word: string
  gap: number
  label: string
  // pixels to slide toward the middle box when the round ends
  slide?: number
  won?: boolean
}) => {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    // on the second frame: the empty bar has to be drawn once to animate
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setShown(true))
    })
    return () => cancelAnimationFrame(id)
  }, [])
  // on a win the bars fill completely and turn green
  const { fill, heat } = won ? { fill: 1, heat: 1 } : barLook(gap)
  return (
    <div
      data-testid={testId}
      className="relative h-16 w-full overflow-hidden rounded-xl bg-slate-700 text-white shadow-inner dark:bg-slate-800"
      style={{
        transform: `translateY(${slide}px)`,
        transition: 'transform 700ms cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      <div
        data-testid={`${testId}-fill`}
        className="bar-fill absolute inset-y-0 left-0"
        style={{
          ...heatStyle(shown ? heat : 0),
          width: `${shown ? fill * 100 : 0}%`,
          transition:
            'width 1800ms cubic-bezier(0.25, 0.8, 0.3, 1), background-position 1800ms ease-out',
        }}
      />
      <div className="relative flex h-full items-center justify-between gap-3 px-4">
        <span className="truncate text-xl font-semibold" style={textShadow}>
          {word}
        </span>
        <span className="shrink-0 text-right leading-tight" style={textShadow}>
          <span className="block text-lg font-bold">
            <CountingNumber value={gap} />
          </span>
          <span className="block text-xs">{label}</span>
        </span>
      </div>
    </div>
  )
}

// Every guess of a finished round, in order, with a bar and its distance.
const GuessList = ({
  answer,
  guesses,
}: {
  answer: string
  guesses: string[]
}) => (
  <ol data-testid="guess-list" className="flex flex-col gap-1.5 pb-2">
    {guesses.map((g, i) => {
      const clue = clueFor(g, answer)
      const { fill, heat } =
        clue.direction === 'correct'
          ? { fill: 1, heat: 1 }
          : barLook(clue.distance)
      return (
        <li
          key={g}
          data-testid="guess-row"
          className="relative h-9 overflow-hidden rounded-lg bg-slate-700 text-white dark:bg-slate-800"
        >
          <div
            className="bar-fill absolute inset-y-0 left-0"
            style={{ ...heatStyle(heat), width: `${fill * 100}%` }}
          />
          <div
            className="relative flex h-full items-center justify-between px-3 text-sm"
            style={textShadow}
          >
            <span className="truncate font-semibold">
              {i + 1}. {g}
            </span>
            <span className="shrink-0">
              {clue.direction === 'correct'
                ? 'Correct'
                : `${clue.distance.toLocaleString()} ${
                    clue.direction === 'before'
                      ? 'alphabetically after'
                      : 'alphabetically before'
                  }`}
            </span>
          </div>
        </li>
      )
    })}
  </ol>
)

export const MiddlingBoard = ({
  puzzle,
  guesses,
  typed,
  isWon,
  isLost,
  onPlayAgain,
}: Props) => {
  const isOver = isWon || isLost
  const [showGuesses, setShowGuesses] = useState(false)
  useEffect(() => setShowGuesses(false), [puzzle.answer])
  // bars slide in to meet the answer box: all the way on a win, a little on
  // a loss
  const slide = isWon ? 12 : isLost ? 6 : 0
  const { lower, upper } = currentBounds(puzzle, guesses)
  const left = MIDDLING_MAX_GUESSES - guesses.length
  // the starting words always read as exactly START_DISTANCE away
  const gapTo = (bound: string, start: string) =>
    bound === start ? START_DISTANCE : distance(bound, puzzle.answer)

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-3 px-3">
      {/* keyed by round so a new puzzle animates in from empty */}
      <Bar
        key={`lower-${puzzle.answer}-${puzzle.lower}`}
        testId="bar-lower"
        word={lower}
        gap={gapTo(lower, puzzle.lower)}
        label="alphabetically before"
        slide={slide}
        won={isWon}
      />

      <div
        data-testid="middle-box"
        className={classnames(
          isWon && 'win-pulse',
          'flex min-h-[4.5rem] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center',
          isWon
            ? 'border-green-500 bg-green-500 text-white'
            : isLost
            ? 'border-red-400 bg-red-400 text-white'
            : 'border-slate-300 text-gray-900 dark:border-slate-500 dark:text-white'
        )}
      >
        {isOver ? (
          <>
            <span
              className={classnames(
                'text-2xl font-bold tracking-wide',
                isLost && 'answer-fade'
              )}
            >
              {puzzle.answer}
            </span>
            <span className={classnames('text-xs', isLost && 'answer-fade')}>
              {isWon
                ? `Found in ${guesses.length} ${
                    guesses.length === 1 ? 'guess' : 'guesses'
                  }`
                : 'Out of guesses'}
            </span>
          </>
        ) : typed ? (
          <span
            aria-label="Your guess"
            className="text-2xl font-bold uppercase tracking-widest"
          >
            {typed}
          </span>
        ) : (
          <span className="text-lg font-medium">
            {left} {left === 1 ? 'guess' : 'guesses'} remaining
          </span>
        )}
      </div>

      <Bar
        key={`upper-${puzzle.answer}-${puzzle.upper}`}
        testId="bar-upper"
        word={upper}
        gap={gapTo(upper, puzzle.upper)}
        label="alphabetically after"
        slide={-slide}
        won={isWon}
      />

      {isOver && (
        <div className="mt-1 flex flex-col items-center gap-3 text-center">
          <PlayAgainButton onClick={onPlayAgain} />
          <button
            type="button"
            data-testid="toggle-guesses"
            className="text-sm font-medium text-slate-600 underline dark:text-slate-300"
            onClick={() => setShowGuesses((v) => !v)}
          >
            {showGuesses ? 'Hide guesses' : 'Show guesses'}
          </button>
        </div>
      )}
      {isOver && showGuesses && (
        <GuessList answer={puzzle.answer} guesses={guesses} />
      )}
    </div>
  )
}
