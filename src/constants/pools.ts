import { ANIMALS_BY_LENGTH } from './animals'
import { BABIES_BY_LENGTH } from './babies'
import { MAX_WORD_LENGTH, MIN_WORD_LENGTH } from './buckets'
import { GROUPS_BY_LENGTH } from './groups'

export type Category = 'animals' | 'babies' | 'groups'

export const CATEGORIES: {
  id: Category
  label: string
  // shown under the setting, and as the small hint above the board
  description: string
  hint: string
}[] = [
  {
    id: 'animals',
    label: 'Animals',
    description: 'Tiger, rabbit, giraffe',
    hint: 'Animal',
  },
  {
    id: 'babies',
    label: 'Baby animals',
    description: 'Kitten, calf, gosling',
    hint: 'Baby animal',
  },
  {
    id: 'groups',
    label: 'Animal groups',
    description: 'Herd, flock, murder',
    hint: 'Group of animals',
  },
]

export const ALL_CATEGORIES: Category[] = CATEGORIES.map((c) => c.id)

export const POOLS: Record<Category, Record<number, string[]>> = {
  animals: ANIMALS_BY_LENGTH,
  babies: BABIES_BY_LENGTH,
  groups: GROUPS_BY_LENGTH,
}

export const SUPPORTED_LENGTHS = Array.from(
  { length: MAX_WORD_LENGTH - MIN_WORD_LENGTH + 1 },
  (_, i) => MIN_WORD_LENGTH + i
)

// Words of one length across the chosen categories.
export const wordsFor = (categories: Category[], length: number) =>
  categories.flatMap((c) => POOLS[c][length] || [])

// Which category a word belongs to (a word could be in two; first wins).
export const categoryOf = (word: string): Category | undefined => {
  const lower = word.toLowerCase()
  return ALL_CATEGORIES.find((c) => POOLS[c][lower.length]?.includes(lower))
}
