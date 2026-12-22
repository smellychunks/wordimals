import { CSSProperties } from 'react'

import { MAX_CHALLENGES } from '../../constants/settings'
import { unicodeLength } from '../../lib/words'
import { CompletedRow } from './CompletedRow'
import { CurrentRow } from './CurrentRow'
import { EmptyRow } from './EmptyRow'

type Props = {
  solution: string
  guesses: string[]
  currentGuess: string
  isRevealing?: boolean
  currentRowClassName: string
}

export const Grid = ({
  solution,
  guesses,
  currentGuess,
  isRevealing,
  currentRowClassName,
}: Props) => {
  const length = unicodeLength(solution)
  const empties =
    guesses.length < MAX_CHALLENGES - 1
      ? Array.from(Array(MAX_CHALLENGES - 1 - guesses.length))
      : []

  // The board width is the only hint about the word length, so cells shrink
  // as needed to keep the longest words on screen (see .cell-box in index.css).
  const style = { '--word-length': length } as CSSProperties

  return (
    <div style={style} data-testid="grid" data-word-length={length}>
      {guesses.map((guess, i) => (
        <CompletedRow
          key={i}
          solution={solution}
          guess={guess}
          isRevealing={isRevealing && guesses.length - 1 === i}
        />
      ))}
      {guesses.length < MAX_CHALLENGES && (
        <CurrentRow
          guess={currentGuess}
          length={length}
          className={currentRowClassName}
        />
      )}
      {empties.map((_, i) => (
        <EmptyRow key={i} length={length} />
      ))}
    </div>
  )
}
