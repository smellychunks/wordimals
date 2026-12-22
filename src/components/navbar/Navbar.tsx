import {
  ChartBarIcon,
  ChevronDownIcon,
  CogIcon,
  InformationCircleIcon,
} from '@heroicons/react/outline'
import classnames from 'classnames'
import { useEffect, useRef, useState } from 'react'

import { GAMES, Game, gameTitle } from '../../lib/games'

type Props = {
  game: Game
  setGame: (game: Game) => void
  setIsInfoModalOpen: (value: boolean) => void
  setIsStatsModalOpen: (value: boolean) => void
  setIsSettingsModalOpen: (value: boolean) => void
}

export const Navbar = ({
  game,
  setGame,
  setIsInfoModalOpen,
  setIsStatsModalOpen,
  setIsSettingsModalOpen,
}: Props) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isMenuOpen) return
    const close = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node)) setIsMenuOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [isMenuOpen])

  return (
    <div>
      <div className="flex items-center justify-between px-3 py-2 short:h-auto">
        <div className="flex w-16 items-center justify-start">
          <InformationCircleIcon
            role="button"
            aria-label="How to play"
            className="h-6 w-6 cursor-pointer dark:stroke-white"
            onClick={() => setIsInfoModalOpen(true)}
          />
        </div>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isMenuOpen}
            aria-label="Switch game"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="flex items-center gap-1 text-center text-2xl font-bold dark:text-white sm:text-3xl"
          >
            {gameTitle(game)}
            <ChevronDownIcon className="h-4 w-4 dark:stroke-white" />
          </button>
          {isMenuOpen && (
            <ul
              role="listbox"
              className="absolute left-1/2 z-20 mt-2 w-56 -translate-x-1/2 overflow-hidden rounded-lg bg-white text-left shadow-lg ring-1 ring-black ring-opacity-5 dark:bg-slate-800 dark:ring-slate-600"
            >
              {GAMES.map((g) => (
                <li
                  key={g.id}
                  role="option"
                  aria-selected={g.id === game}
                  onClick={() => {
                    setIsMenuOpen(false)
                    setGame(g.id)
                  }}
                  className={classnames(
                    'cursor-pointer px-4 py-2.5',
                    g.id === game
                      ? 'bg-green-50 dark:bg-green-900/30'
                      : 'hover:bg-gray-50 dark:hover:bg-slate-700'
                  )}
                >
                  <p className="text-base font-semibold text-gray-900 dark:text-white">
                    {g.title}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-300">
                    {g.blurb}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex w-16 items-center justify-end">
          <ChartBarIcon
            role="button"
            aria-label="Statistics"
            className="mr-3 h-6 w-6 cursor-pointer dark:stroke-white"
            onClick={() => setIsStatsModalOpen(true)}
          />
          <CogIcon
            role="button"
            aria-label="Settings"
            className="h-6 w-6 cursor-pointer dark:stroke-white"
            onClick={() => setIsSettingsModalOpen(true)}
          />
        </div>
      </div>
      <hr></hr>
    </div>
  )
}
