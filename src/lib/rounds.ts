import { MutableRefObject } from 'react'

import { History } from './history'

// What the rest of the app needs to know about the Middling or Hexicon round
// on screen. The games themselves load on demand, with their dictionary.
export type RoundStatus = {
  isWon: boolean
  isLost: boolean
  guessCount: number
}

export const NO_ROUND: RoundStatus = {
  isWon: false,
  isLost: false,
  guessCount: 0,
}

export type RoundControls = {
  newGame: () => void
  // Replace an untouched puzzle that turns out to have been played before,
  // e.g. on another device.
  avoidRepeat: () => void
}

export type GameProps = {
  getHistory: () => History
  onStatus: (status: RoundStatus) => void
  // count: wrong guesses (Middling) or final rank (Hexicon)
  onComplete: (count: number, wordKey: string) => void
  controls: MutableRefObject<RoundControls | null>
}
