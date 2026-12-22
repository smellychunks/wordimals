import { ShareIcon } from '@heroicons/react/outline'
import classnames from 'classnames'

import {
  GUESS_DISTRIBUTION_TEXT,
  SHARE_TEXT,
  STATISTICS_TITLE,
} from '../../constants/strings'
import { GameStats } from '../../lib/localStorage'
import { shareStatus } from '../../lib/share'
import { PlayAgainButton } from '../PlayAgainButton'
import { Histogram } from '../stats/Histogram'
import { StatBar } from '../stats/StatBar'
import { BaseModal } from './BaseModal'

type Props = {
  isOpen: boolean
  handleClose: () => void
  solution: string
  guesses: string[]
  gameStats: GameStats
  isGameLost: boolean
  isGameWon: boolean
  handleShareToClipboard: () => void
  handleShareFailure: () => void
  // Middling has no share card yet
  hideShare?: boolean
  // shown under the title when stats are for a special mode, e.g. Classic
  modeLabel?: string
  // labels for the histogram rows (default 1, 2, 3...)
  rowLabels?: string[]
  handlePlayAgain: () => void
  isHardMode: boolean
  isDarkMode: boolean
  isHighContrastMode: boolean
  numberOfGuessesMade: number
}

export const StatsModal = ({
  isOpen,
  handleClose,
  solution,
  guesses,
  gameStats,
  isGameLost,
  isGameWon,
  handleShareToClipboard,
  handleShareFailure,
  hideShare,
  modeLabel,
  rowLabels,
  handlePlayAgain,
  isHardMode,
  isDarkMode,
  isHighContrastMode,
  numberOfGuessesMade,
}: Props) => {
  if (gameStats.totalGames <= 0) {
    return (
      <BaseModal
        title={STATISTICS_TITLE}
        isOpen={isOpen}
        handleClose={handleClose}
      >
        {modeLabel && (
          <p className="-mt-1 mb-3 text-center text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
            {modeLabel}
          </p>
        )}
        <StatBar gameStats={gameStats} />
      </BaseModal>
    )
  }
  return (
    <BaseModal
      title={STATISTICS_TITLE}
      isOpen={isOpen}
      handleClose={handleClose}
    >
      {modeLabel && (
        <p className="-mt-1 mb-3 text-center text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
          {modeLabel}
        </p>
      )}
      <StatBar gameStats={gameStats} />
      <h4 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
        {GUESS_DISTRIBUTION_TEXT}
      </h4>
      <Histogram
        gameStats={gameStats}
        isGameWon={isGameWon}
        numberOfGuessesMade={numberOfGuessesMade}
        rowLabels={rowLabels}
      />
      {(isGameLost || isGameWon) && (
        <div
          className={classnames(
            'mt-5 items-center items-stretch justify-center text-center dark:text-white sm:mt-6',
            hideShare ? 'columns-1' : 'columns-2'
          )}
        >
          <div>
            <PlayAgainButton
              onClick={handlePlayAgain}
              className="mt-2 w-full"
            />
          </div>
          {!hideShare && (
            <div>
              <button
                type="button"
                className="mt-2 inline-flex w-full items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-center text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:text-base"
                onClick={() => {
                  shareStatus(
                    solution,
                    guesses,
                    isGameLost,
                    isHardMode,
                    isDarkMode,
                    isHighContrastMode,
                    handleShareToClipboard,
                    handleShareFailure
                  )
                }}
              >
                <ShareIcon className="mr-2 h-6 w-6 cursor-pointer dark:stroke-white" />
                {SHARE_TEXT}
              </button>
            </div>
          )}
        </div>
      )}
    </BaseModal>
  )
}
