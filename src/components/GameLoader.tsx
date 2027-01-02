import { ComponentType, useEffect, useState } from 'react'

import { GameProps } from '../lib/rounds'

type LoadableGame = 'middling' | 'hexicon'

const imports: Record<
  LoadableGame,
  () => Promise<{ default: ComponentType<GameProps> }>
> = {
  middling: () => import('./middling/MiddlingGame'),
  hexicon: () => import('./hexicon/HexiconGame'),
}

const loaded: Partial<Record<LoadableGame, ComponentType<GameProps>>> = {}

const loadGameCode = async (game: LoadableGame) => {
  loaded[game] = (await imports[game]()).default
}

// Fetch both games ahead of time, so switching is instant and works offline.
export const preloadGames = () =>
  Promise.all([loadGameCode('middling'), loadGameCode('hexicon')])

// Shows Middling or Hexicon. Their code and 1.5 MB dictionary are separate
// files, so they don't hold up the app's start.
export const GameLoader = ({
  game,
  ...props
}: GameProps & { game: LoadableGame }) => {
  const [, redraw] = useState(0)
  const [failed, setFailed] = useState(false)
  const Loaded = loaded[game]

  useEffect(() => {
    if (loaded[game]) return
    let cancelled = false
    loadGameCode(game)
      .then(() => !cancelled && redraw((n) => n + 1))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [game])

  if (Loaded) return <Loaded {...props} />
  return (
    <div className="flex grow flex-col items-center justify-center gap-4 text-sm text-gray-500 dark:text-gray-400">
      {failed ? (
        <>
          <p role="alert">Couldn't load the game. Is the server reachable?</p>
          <button
            type="button"
            className="rounded-full bg-indigo-600 px-5 py-2.5 font-semibold text-white"
            // also picks up the new version if the server was just updated
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  )
}
