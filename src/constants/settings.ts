export const MAX_CHALLENGES = 6
export const ALERT_TIME_MS = 2000
export const LONG_ALERT_TIME_MS = 10000
export const REVEAL_TIME_MS = 350
export const WELCOME_INFO_MODAL_MS = 350
export const DISCOURAGE_INAPP_BROWSERS = true

// Guesses allowed per game, which also sizes each mode's win distribution.
export const GUESSES_FOR_MODE = {
  animals: 6,
  classic: 6,
  middling: 10,
  // one column per rank, Beginner to Queen Bee
  hexicon: 10,
} as const
