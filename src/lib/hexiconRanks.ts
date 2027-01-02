// Hexicon's rank ladder and history key, apart from the game itself so the stats
// screens can use them without loading the dictionary.

export type Rank = { name: string; percent: number }

// Same ladder as the game this is inspired by.
export const RANKS: Rank[] = [
  { name: 'Beginner', percent: 0 },
  { name: 'Good Start', percent: 2 },
  { name: 'Moving Up', percent: 5 },
  { name: 'Good', percent: 8 },
  { name: 'Solid', percent: 15 },
  { name: 'Nice', percent: 25 },
  { name: 'Great', percent: 40 },
  { name: 'Amazing', percent: 50 },
  { name: 'Genius', percent: 70 },
  { name: 'Queen Bee', percent: 100 },
]
export const GENIUS_INDEX = 8
export const QUEEN_INDEX = 9

// Hexicon words are stored in the shared word history under this prefix, keyed
// by the pangram, so each game's counts stay separate.
export const historyKey = (pangram: string) => `h:${pangram.toLowerCase()}`
