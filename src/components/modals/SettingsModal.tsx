import classnames from 'classnames'
import { useEffect, useState } from 'react'

import { CATEGORIES, Category } from '../../constants/pools'
import {
  HARD_MODE_DESCRIPTION,
  HIGH_CONTRAST_MODE_DESCRIPTION,
} from '../../constants/strings'
import { GAMES, Game } from '../../lib/games'
import { LengthRange, ThemeMode } from '../../lib/preferences'
import { BaseModal } from './BaseModal'
import { LengthSlider } from './LengthSlider'
import { SettingsToggle } from './SettingsToggle'

type Props = {
  game: Game
  handleGame: (game: Game) => void
  isOpen: boolean
  handleClose: () => void
  isHardMode: boolean
  handleHardMode: Function
  themeMode: ThemeMode
  handleThemeMode: (mode: ThemeMode) => void
  isHighContrastMode: boolean
  handleHighContrastMode: Function
  categories: Category[]
  handleCategory: (category: Category, enabled: boolean) => void
  lengthRange: LengthRange
  handleLengthRange: (range: LengthRange) => void
  classicMode: boolean
  handleClassicMode: (classic: boolean) => void
  // null when history is kept on this device only
  profileName: string | null
  handleOpenProfile: () => void
  handleNewGame: () => void
}

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

export const SettingsModal = ({
  game,
  handleGame,
  isOpen,
  handleClose,
  isHardMode,
  handleHardMode,
  themeMode,
  handleThemeMode,
  isHighContrastMode,
  handleHighContrastMode,
  categories,
  handleCategory,
  lengthRange,
  handleLengthRange,
  classicMode,
  handleClassicMode,
  profileName,
  handleOpenProfile,
  handleNewGame,
}: Props) => {
  const [isConfirmingNewGame, setIsConfirmingNewGame] = useState(false)

  useEffect(() => {
    if (!isOpen) setIsConfirmingNewGame(false)
  }, [isOpen])

  const sectionTitle =
    'mt-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-300'

  return (
    <BaseModal title="Settings" isOpen={isOpen} handleClose={handleClose}>
      <div className="mt-2 flex flex-col">
        <p className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-300">
          Game
        </p>
        <div
          role="radiogroup"
          aria-label="Game"
          className="mt-2 flex rounded-lg bg-gray-200 p-1 dark:bg-slate-700"
        >
          {GAMES.map((g) => (
            <button
              key={g.id}
              role="radio"
              aria-checked={game === g.id}
              onClick={() => handleGame(g.id)}
              className={classnames(
                'flex-1 rounded-md py-1.5 text-sm font-medium',
                game === g.id
                  ? 'bg-white text-gray-900 shadow dark:bg-slate-500 dark:text-white'
                  : 'text-gray-600 dark:text-gray-300'
              )}
            >
              {g.title}
            </button>
          ))}
        </div>

        {game === 'wordimals' && (
          <>
            <p className={sectionTitle}>Words</p>
            <SettingsToggle
              settingName="Classic Wordle"
              flag={classicMode}
              handleFlag={handleClassicMode}
              description="The standard 5-letter word list, with its own stats"
            />
            <div
              aria-disabled={classicMode}
              className={classnames({
                'pointer-events-none opacity-40': classicMode,
              })}
            >
              <div className="flex flex-col divide-y">
                {CATEGORIES.map((c) => {
                  const enabled = categories.includes(c.id)
                  return (
                    <SettingsToggle
                      key={c.id}
                      settingName={c.label}
                      flag={enabled}
                      // always keep at least one category on
                      handleFlag={(on: boolean) =>
                        (on || categories.length > 1) &&
                        handleCategory(c.id, on)
                      }
                      description={c.description}
                    />
                  )
                })}
              </div>
              <div className="pt-3 pb-1 text-left">
                <div className="flex items-baseline justify-between text-gray-500 dark:text-gray-300">
                  <p className="leading-none">Word length</p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {classicMode
                      ? '5 letters'
                      : lengthRange.min === lengthRange.max
                      ? `${lengthRange.min} letters`
                      : `${lengthRange.min}–${lengthRange.max} letters`}
                  </p>
                </div>
                <div className="mt-2">
                  <LengthSlider
                    value={lengthRange}
                    onChange={handleLengthRange}
                    disabled={classicMode}
                  />
                </div>
              </div>
            </div>

            <p className={sectionTitle}>Play</p>
            <div className="flex flex-col divide-y">
              <SettingsToggle
                settingName="Hard Mode"
                flag={isHardMode}
                handleFlag={handleHardMode}
                description={HARD_MODE_DESCRIPTION}
              />
              <SettingsToggle
                settingName="High Contrast Mode"
                flag={isHighContrastMode}
                handleFlag={handleHighContrastMode}
                description={HIGH_CONTRAST_MODE_DESCRIPTION}
              />
            </div>
          </>
        )}

        <p className={sectionTitle}>Appearance</p>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="mt-2 flex rounded-lg bg-gray-200 p-1 dark:bg-slate-700"
        >
          {THEMES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={themeMode === t.id}
              onClick={() => handleThemeMode(t.id)}
              className={classnames(
                'flex-1 rounded-md py-1.5 text-sm font-medium',
                themeMode === t.id
                  ? 'bg-white text-gray-900 shadow dark:bg-slate-500 dark:text-white'
                  : 'text-gray-600 dark:text-gray-300'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {profileName !== null && (
          <>
            <p className={sectionTitle}>History</p>
            <div className="mt-2 flex items-center justify-between gap-4 text-left">
              <div className="min-w-0 text-gray-500 dark:text-gray-300">
                <p className="leading-none">
                  {profileName ? 'Playing as' : 'Not signed in'}
                </p>
                <p className="mt-1 truncate text-base font-semibold text-gray-900 dark:text-white">
                  {profileName || 'History stays on this device'}
                </p>
              </div>
              <button
                onClick={handleOpenProfile}
                className="shrink-0 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 dark:border-gray-500 dark:text-gray-200"
              >
                {profileName ? 'Change' : 'Add name'}
              </button>
            </div>
          </>
        )}

        <div className="mt-6 border-t pt-4 text-left">
          {isConfirmingNewGame ? (
            <div>
              <p className="text-sm text-gray-700 dark:text-gray-200">
                Start a new game? The current round will be dropped.
              </p>
              <div className="mt-3 flex gap-3">
                <button
                  onClick={() => setIsConfirmingNewGame(false)}
                  className="flex-1 rounded-md border border-gray-300 py-2 text-sm text-gray-700 dark:border-gray-500 dark:text-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setIsConfirmingNewGame(false)
                    handleNewGame()
                  }}
                  className="flex-1 rounded-md bg-green-600 py-2 text-sm font-medium text-white hover:bg-green-700"
                >
                  New game
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsConfirmingNewGame(true)}
              className="w-full rounded-md border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-500 dark:text-gray-200 dark:hover:bg-slate-700"
            >
              New game
            </button>
          )}
        </div>
      </div>
    </BaseModal>
  )
}
