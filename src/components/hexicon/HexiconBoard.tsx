import classnames from 'classnames'
import { useEffect, useState } from 'react'

import {
  Puzzle,
  RANKS,
  isPangram,
  lettersOf,
  wordPoints,
} from '../../lib/hexicon'
import { PlayAgainButton } from '../PlayAgainButton'

const W = 84 // cell width in px (pointy-top hexagons)
const H = Math.round(W * 1.1547)
const GAP = 4
const clip = 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)'

// Offsets of the six outer cells around the centre, clockwise from the top left.
const SPOTS = [
  [-0.5, -0.75],
  [0.5, -0.75],
  [1, 0],
  [0.5, 0.75],
  [-0.5, 0.75],
  [-1, 0],
]

type Props = {
  puzzle: Puzzle
  found: string[]
  common: string[]
  typed: string
  score: number
  total: number
  rank: number
  over: boolean
  onLetter: (letter: string) => void
  onDelete: () => void
  onEnter: () => void
  onShuffle: () => void
  onReveal: () => void
  onPlayAgain: () => void
}

const Cell = ({
  letter,
  x,
  y,
  isCenter,
  onPress,
  disabled,
}: {
  letter: string
  x: number
  y: number
  isCenter: boolean
  onPress: () => void
  disabled: boolean
}) => (
  <button
    type="button"
    aria-label={`Letter ${letter.toUpperCase()}`}
    data-testid={isCenter ? 'hex-center' : 'hex-outer'}
    disabled={disabled}
    onClick={onPress}
    className={classnames(
      'absolute flex items-center justify-center text-3xl font-bold uppercase transition-transform duration-100 active:scale-95',
      isCenter
        ? 'bg-amber-400 text-gray-900'
        : 'bg-slate-200 text-gray-900 dark:bg-slate-600 dark:text-white'
    )}
    style={{ width: W, height: H, left: x, top: y, clipPath: clip }}
  >
    {letter}
  </button>
)

// Letters outside the puzzle are dimmed so the player can see a typo.
const Typed = ({ typed, puzzle }: { typed: string; puzzle: Puzzle }) => {
  const letters = lettersOf(puzzle)
  return (
    <div
      aria-label="Your word"
      data-testid="typed-word"
      className="flex h-10 items-center justify-center text-3xl font-bold uppercase tracking-widest"
    >
      {typed ? (
        typed.split('').map((ch, i) => (
          <span
            key={i}
            className={classnames(
              ch === puzzle.center
                ? 'text-amber-500'
                : letters.includes(ch)
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 dark:text-gray-500'
            )}
          >
            {ch}
          </span>
        ))
      ) : (
        <span className="text-base font-medium normal-case tracking-normal text-gray-400">
          Type or tap letters
        </span>
      )}
    </div>
  )
}

const RoundButton = ({
  label,
  onClick,
  testId,
}: {
  label: string
  onClick: () => void
  testId?: string
}) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-gray-900 active:bg-slate-200 dark:border-slate-500 dark:text-white dark:active:bg-slate-600"
  >
    {label}
  </button>
)

export const HexiconBoard = ({
  puzzle,
  found,
  common,
  typed,
  score,
  total,
  rank,
  over,
  onLetter,
  onDelete,
  onEnter,
  onShuffle,
  onReveal,
  onPlayAgain,
}: Props) => {
  const [confirmReveal, setConfirmReveal] = useState(false)
  const [showList, setShowList] = useState(false)
  useEffect(() => {
    setConfirmReveal(false)
    setShowList(false)
  }, [puzzle.pangram])

  // physical keyboard
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Enter') onEnter()
      else if (e.code === 'Backspace') onDelete()
      else if (/^[a-zA-Z]$/.test(e.key)) onLetter(e.key)
    }
    window.addEventListener('keyup', listener)
    return () => window.removeEventListener('keyup', listener)
  }, [onEnter, onDelete, onLetter])

  const letters = lettersOf(puzzle)
  const cx = (W * 3 + GAP * 2) / 2 - W / 2
  const cy = (H * 2.5 + GAP * 3) / 2 - H / 2
  const spacingX = W + GAP
  const spacingY = H + GAP

  // when the round is over, list every familiar word plus any extra the
  // player found
  const familiar = new Set(common)
  const extras = found.filter((w) => !familiar.has(w))
  const allWords = [...common, ...extras].sort()
  const progress = (rank / (RANKS.length - 1)) * 100

  // Words in the order found, with a marker where each rank was reached and
  // the points still needed for the ranks ahead.
  const need = RANKS.map((r) => Math.ceil((r.percent / 100) * total))
  const rankAt = (pts: number) => {
    let r = 0
    for (let i = 0; i < RANKS.length - 1; i++) if (pts >= need[i]) r = i
    return r
  }
  type Row =
    | { kind: 'rank'; name: string; label: string; reached: boolean }
    | {
        kind: 'word'
        word: string
        points: number
        total: number
        pangram: boolean
      }
  const timeline: Row[] = [
    { kind: 'rank', name: RANKS[0].name, label: 'start', reached: true },
  ]
  let run = 0
  let cur = 0
  found.forEach((w) => {
    const pts = wordPoints(w, letters)
    run += pts
    timeline.push({
      kind: 'word',
      word: w,
      points: pts,
      total: run,
      pangram: isPangram(w, letters),
    })
    const r = rankAt(run)
    for (; cur < r; ) {
      cur++
      timeline.push({
        kind: 'rank',
        name: RANKS[cur].name,
        label: `${need[cur]} pts`,
        reached: true,
      })
    }
  })

  const foundList = (
    <ol
      data-testid="found-list"
      className={classnames(
        'px-3 py-2 text-sm',
        !over &&
          'max-h-72 overflow-y-auto border-t border-slate-200 dark:border-slate-600'
      )}
    >
      {timeline.map((row, i) =>
        row.kind === 'rank' ? (
          <li
            key={`r${i}`}
            data-testid="rank-row"
            className={classnames(
              'my-1 flex items-center justify-between rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide',
              row.reached
                ? 'bg-amber-400 text-gray-900'
                : 'bg-slate-200 text-gray-500 dark:bg-slate-700 dark:text-gray-400'
            )}
          >
            <span>{row.name}</span>
            <span>{row.label}</span>
          </li>
        ) : (
          <li
            key={`w${i}`}
            data-testid="found-word"
            className="flex items-center justify-between py-0.5"
          >
            <span
              className={classnames(row.pangram && 'font-bold text-amber-500')}
            >
              {row.word}
            </span>
            <span className="text-gray-500 dark:text-gray-400">
              +{row.points}
              <span className="ml-3 inline-block w-8 text-right text-xs">
                {row.total}
              </span>
            </span>
          </li>
        )
      )}
    </ol>
  )

  const missed = allWords.filter((w) => !found.includes(w))

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 px-3 text-gray-900 dark:text-white">
      <div className="w-full">
        <div className="mb-1 flex items-baseline justify-between text-sm">
          <span data-testid="rank-name" className="text-lg font-bold">
            {RANKS[rank].name}
          </span>
          <span data-testid="score" className="font-medium">
            {score} {score === 1 ? 'point' : 'points'}
          </span>
        </div>
        <div className="relative h-2 rounded-full bg-slate-300 dark:bg-slate-600">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-amber-400 transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-between">
            {RANKS.map((r, i) => (
              <span
                key={r.name}
                className={classnames(
                  'h-3 w-3 rounded-full border-2 border-white dark:border-slate-900',
                  i <= rank ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
                )}
              />
            ))}
          </div>
        </div>
      </div>

      {!over && (
        <div className="w-full rounded-xl border border-slate-300 dark:border-slate-500">
          <button
            type="button"
            data-testid="found-summary"
            aria-expanded={showList}
            onClick={() => setShowList((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-sm"
          >
            <span data-testid="bar-score" className="font-semibold">
              {found.length} {found.length === 1 ? 'word' : 'words'}
            </span>
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300">
              {showList ? 'Hide ▲' : 'View all ▼'}
            </span>
          </button>
          {!showList && found.length > 0 && (
            <p className="truncate px-3 pb-2 text-sm text-gray-500 dark:text-gray-400">
              {[...found].slice(-4).reverse().join(' · ')}
            </p>
          )}
          {showList && foundList}
        </div>
      )}

      {over && (
        <p
          data-testid="round-over"
          className="w-full rounded-xl bg-slate-200 px-3 py-2 text-center text-sm font-medium dark:bg-slate-700"
        >
          Round over: you found {found.filter((w) => familiar.has(w)).length} of{' '}
          {common.length} everyday words
        </p>
      )}

      {!over && <Typed typed={typed} puzzle={puzzle} />}

      {!over && (
        <div
          className="relative"
          style={{ width: W * 3 + GAP * 2, height: H * 2.5 + GAP * 3 }}
        >
          <Cell
            letter={puzzle.center}
            x={cx}
            y={cy}
            isCenter
            disabled={over}
            onPress={() => onLetter(puzzle.center)}
          />
          {puzzle.outer.map((l, i) => (
            <Cell
              key={`${l}-${i}`}
              letter={l}
              x={cx + SPOTS[i][0] * spacingX}
              y={cy + SPOTS[i][1] * spacingY}
              isCenter={false}
              disabled={over}
              onPress={() => onLetter(l)}
            />
          ))}
        </div>
      )}

      {!over ? (
        <>
          <div className="flex items-center gap-3">
            <RoundButton
              label="Delete"
              onClick={onDelete}
              testId="hex-delete"
            />
            <RoundButton
              label="Shuffle"
              onClick={onShuffle}
              testId="hex-shuffle"
            />
            <RoundButton label="Enter" onClick={onEnter} testId="hex-enter" />
          </div>
          <button
            type="button"
            data-testid="reveal"
            className="text-sm font-medium text-slate-600 underline dark:text-slate-300"
            onClick={() => setConfirmReveal(true)}
          >
            Give up and reveal words
          </button>
          {confirmReveal && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Give up?"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
            >
              <div className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-slate-800">
                <p className="mb-1 text-lg font-bold">Give up?</p>
                <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
                  This ends the round and shows every word. You are at{' '}
                  {RANKS[rank].name} with {score} of {total} possible points.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="reveal-confirm"
                    className="rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white"
                    onClick={onReveal}
                  >
                    Yes, reveal the words
                  </button>
                  <button
                    type="button"
                    data-testid="reveal-cancel"
                    className="rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold dark:border-slate-500"
                    onClick={() => setConfirmReveal(false)}
                  >
                    Keep playing
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <PlayAgainButton onClick={onPlayAgain} />
          <div className="w-full pb-4" data-testid="all-words">
            <div className="rounded-xl border border-slate-300 dark:border-slate-500">
              <p className="px-3 pt-2 text-sm font-semibold">
                Found ({found.length})
              </p>
              {foundList}
            </div>
            <p className="mt-4 mb-1 text-sm font-semibold">
              Missed ({missed.length})
            </p>
            <ul className="text-sm">
              {missed.map((w) => (
                <li
                  key={w}
                  data-testid="word-missed"
                  className="flex items-center justify-between border-b border-slate-200 py-0.5 text-gray-600 dark:border-slate-700 dark:text-gray-300"
                >
                  <span
                    className={classnames(
                      isPangram(w, letters) && 'font-bold text-amber-500'
                    )}
                  >
                    {w}
                  </span>
                  <span className="text-xs">+{wordPoints(w, letters)}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
