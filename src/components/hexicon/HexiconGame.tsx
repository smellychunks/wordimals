import { useEffect } from 'react'

import { useAlert } from '../../context/AlertContext'
import { GENIUS_INDEX, historyKey } from '../../lib/hexiconRanks'
import { GameProps } from '../../lib/rounds'
import { HexiconResult, useHexicon } from '../../lib/useHexicon'
import { HexiconBoard } from './HexiconBoard'

const PROBLEMS = {
  short: 'Too short',
  letters: 'Bad letters',
  center: 'Missing center letter',
  unknown: 'Not in word list',
  repeat: 'Already found',
}

const praiseFor = (points: number, pangram: boolean) => {
  if (pangram) return 'Pangram!'
  if (points >= 7) return 'Awesome!'
  if (points === 6) return 'Great!'
  return points === 5 ? 'Nice!' : 'Good'
}

const HexiconGame = ({
  getHistory,
  onStatus,
  onComplete,
  controls,
}: GameProps) => {
  const { showError, showSuccess } = useAlert()
  const round = useHexicon({
    getHistory,
    onComplete: (r: HexiconResult) => onComplete(r.rank, historyKey(r.pangram)),
  })
  const { over, rank, newGame, avoidRepeat } = round

  useEffect(
    () =>
      onStatus({
        isWon: over && rank >= GENIUS_INDEX,
        isLost: over && rank < GENIUS_INDEX,
        guessCount: rank + 1, // the stats row to highlight
      }),
    [onStatus, over, rank]
  )
  useEffect(() => {
    controls.current = { newGame, avoidRepeat }
    return () => {
      controls.current = null
    }
  }, [controls, newGame, avoidRepeat])

  const onEnter = () => {
    const result = round.enter()
    if (!result) return
    if ('problem' in result) return showError(PROBLEMS[result.problem])
    showSuccess(
      `${praiseFor(result.points, result.pangram)} +${result.points}`,
      { durationMs: 1200 }
    )
  }

  return (
    <div className="flex min-h-0 grow flex-col justify-start overflow-y-auto pb-6 short:pb-2">
      <HexiconBoard
        puzzle={round.puzzle}
        found={round.found}
        common={round.common}
        typed={round.typed}
        score={round.score}
        total={round.total}
        rank={rank}
        over={over}
        onLetter={round.type}
        onDelete={round.backspace}
        onEnter={onEnter}
        onShuffle={round.shuffle}
        onReveal={round.reveal}
        onPlayAgain={newGame}
      />
    </div>
  )
}

export default HexiconGame
