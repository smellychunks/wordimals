import { useEffect } from 'react'

import { useAlert } from '../../context/AlertContext'
import { historyKey } from '../../lib/middling'
import { GameProps } from '../../lib/rounds'
import { MiddlingResult, useMiddling } from '../../lib/useMiddling'
import { Keyboard } from '../keyboard/Keyboard'
import { MiddlingBoard } from './MiddlingBoard'

const PROBLEMS = {
  letters: 'Letters only',
  short: 'Use at least 3 letters',
  long: 'Too long (15 letters max)',
  unknown: 'Not in word list',
  repeat: 'Already guessed',
}

const NO_GUESSES: string[] = []

const MiddlingGame = ({
  getHistory,
  onStatus,
  onComplete,
  controls,
}: GameProps) => {
  const { showError } = useAlert()
  const round = useMiddling({
    getHistory,
    onComplete: (r: MiddlingResult) =>
      onComplete(r.wrongGuesses, historyKey(r.answer)),
  })
  const { isWon, isLost, newGame, avoidRepeat } = round
  const guessCount = round.guesses.length

  useEffect(
    () => onStatus({ isWon, isLost, guessCount }),
    [onStatus, isWon, isLost, guessCount]
  )
  useEffect(() => {
    controls.current = { newGame, avoidRepeat }
    return () => {
      controls.current = null
    }
  }, [controls, newGame, avoidRepeat])

  const onEnter = () => {
    const problem = round.enter()
    if (problem) showError(PROBLEMS[problem])
  }

  return (
    <>
      <div className="flex min-h-0 grow flex-col overflow-y-auto pb-6 short:pb-2">
        <div className="my-auto">
          <MiddlingBoard
            puzzle={round.puzzle}
            guesses={round.guesses}
            typed={round.typed}
            isWon={isWon}
            isLost={isLost}
            onPlayAgain={newGame}
          />
        </div>
      </div>
      <Keyboard
        onChar={round.type}
        onDelete={round.backspace}
        onEnter={onEnter}
        solution=""
        guesses={NO_GUESSES}
        isRevealing={false}
      />
    </>
  )
}

export default MiddlingGame
