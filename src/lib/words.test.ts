import { ANIMALS_BY_LENGTH } from '../constants/animals'
import { BABIES_BY_LENGTH } from '../constants/babies'
import { CLASSIC_ANSWERS } from '../constants/classic'
import { GROUPS_BY_LENGTH } from '../constants/groups'
import { ALL_CATEGORIES } from '../constants/pools'
import { emptyHistory, recordCompletion } from './history'
import {
  findFirstUnusedReveal,
  isValidSolution,
  isWordInWordList,
  pickNewSolution,
} from './words'

describe('isWordInWordList', () => {
  test('accepts any English word of a supported length', () => {
    expect(isWordInWordList('TABLE')).toBe(true)
    expect(isWordInWordList('rain')).toBe(true)
    expect(isWordInWordList('Kitchen')).toBe(true)
    expect(isWordInWordList('planets')).toBe(true)
  })

  test('classic mode accepts only the standard list', () => {
    expect(isWordInWordList('crane', true)).toBe(true)
    expect(isWordInWordList('aahed', true)).toBe(true)
    expect(isWordInWordList('zorbs', true)).toBe(false)
  })

  test('accepts baby animals and animal groups', () => {
    expect(isWordInWordList('kitten')).toBe(true)
    expect(isWordInWordList('murder')).toBe(true)
  })

  test('accepts animals at every supported length', () => {
    for (const word of ['lion', 'tiger', 'rabbit', 'giraffe']) {
      expect(isWordInWordList(word)).toBe(true)
    }
  })

  test('rejects non-words and unsupported lengths', () => {
    expect(isWordInWordList('QZXJV')).toBe(false)
    expect(isWordInWordList('qzxj')).toBe(false)
    expect(isWordInWordList('ca')).toBe(false)
    expect(isWordInWordList('elephants')).toBe(false)
  })
})

describe('isValidSolution', () => {
  test('classic answers are valid only in classic mode', () => {
    expect(isValidSolution('which', true)).toBe(true)
    expect(isValidSolution('which')).toBe(false)
    expect(isValidSolution('kitten', true)).toBe(false)
  })

  test('only words from the answer pools are valid answers', () => {
    expect(isValidSolution('TIGER')).toBe(true)
    expect(isValidSolution('tiger')).toBe(true)
    expect(isValidSolution('KITTEN')).toBe(true)
    expect(isValidSolution('FLOCK')).toBe(true)
    expect(isValidSolution('TABLE')).toBe(false)
    expect(isValidSolution('WHICH')).toBe(false)
  })
})

const pick = (over: Partial<Parameters<typeof pickNewSolution>[0]> = {}) =>
  pickNewSolution({
    categories: ['animals'],
    history: emptyHistory(),
    ...over,
  })

describe('pickNewSolution', () => {
  test('returns an uppercase answer; length comes from the first roll', () => {
    // random() = 0 picks the shortest length and the first word of it
    expect(pick({ random: () => 0 })).toEqual(
      ANIMALS_BY_LENGTH[3][0].toUpperCase()
    )
    // random() just under 1 picks the longest length and the last word
    const last = ANIMALS_BY_LENGTH[7].slice(-1)[0]
    expect(pick({ random: () => 0.999999 })).toEqual(last.toUpperCase())
  })

  test('covers every supported length', () => {
    const lengths = new Set<number>()
    for (let i = 0; i < 600; i++) lengths.add(pick().length)
    expect(Array.from(lengths).sort()).toEqual([3, 4, 5, 6, 7])
  })

  test('stays inside the chosen length range', () => {
    for (let i = 0; i < 300; i++) {
      const n = pick({ lengths: { min: 4, max: 6 } }).length
      expect(n).toBeGreaterThanOrEqual(4)
      expect(n).toBeLessThanOrEqual(6)
    }
    for (let i = 0; i < 50; i++) {
      expect(pick({ lengths: { min: 5, max: 5 } })).toHaveLength(5)
    }
  })

  test('ignores the range when the categories have nothing in it', () => {
    // animal groups have no 7-letter... they do, but none of length 3 to 3 besides pod/den;
    // a range with no words at all falls back to every length
    const w = pick({ categories: ['groups'], lengths: { min: 7, max: 7 } })
    expect(w).toHaveLength(7)
  })

  test('classic mode draws 5-letter standard answers only', () => {
    for (let i = 0; i < 100; i++) {
      const w = pick({
        classic: true,
        lengths: { min: 3, max: 7 },
      }).toLowerCase()
      expect(w).toHaveLength(5)
      expect(CLASSIC_ANSWERS).toContain(w)
    }
  })

  test('only draws from the chosen categories', () => {
    for (let i = 0; i < 200; i++) {
      const w = pick({ categories: ['babies'] }).toLowerCase()
      expect(BABIES_BY_LENGTH[w.length]).toContain(w)
      const g = pick({ categories: ['groups'] }).toLowerCase()
      expect(GROUPS_BY_LENGTH[g.length]).toContain(g)
    }
  })

  test('mixes categories when several are on', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 600; i++) {
      const w = pick({ categories: ALL_CATEGORIES }).toLowerCase()
      ALL_CATEGORIES.forEach((c) => {
        const pools = {
          animals: ANIMALS_BY_LENGTH,
          babies: BABIES_BY_LENGTH,
          groups: GROUPS_BY_LENGTH,
        }
        if (pools[c][w.length]?.includes(w)) seen.add(c)
      })
    }
    expect(Array.from(seen).sort()).toEqual(['animals', 'babies', 'groups'])
  })

  test('never repeats the previous word', () => {
    const first = ANIMALS_BY_LENGTH[3][0].toUpperCase()
    for (let i = 0; i < 100; i++) {
      expect(pick({ previous: first, random: () => 0 })).not.toEqual(first)
    }
  })

  test('words finished before come up much less often', () => {
    let history = emptyHistory()
    history = recordCompletion(history, 'bear')
    history = recordCompletion(history, 'bear')
    let bear = 0
    let lion = 0
    for (let i = 0; i < 20000; i++) {
      const w = pick({ history })
      if (w === 'BEAR') bear++
      if (w === 'LION') lion++
    }
    // bear has been finished twice (weight 0.04); lion never
    expect(lion).toBeGreaterThan(50)
    expect(bear).toBeLessThan(lion / 5)
  })

  test('still works when every word has been finished', () => {
    let history = emptyHistory()
    for (const w of ANIMALS_BY_LENGTH[3]) history = recordCompletion(history, w)
    for (let i = 0; i < 50; i++) {
      expect(isValidSolution(pick({ history }))).toBe(true)
    }
  })

  test('is not seeded the same way every time', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) seen.add(pick())
    expect(seen.size).toBeGreaterThan(10)
  })
})

describe('findFirstUnusedReveal', () => {
  test('is satisfied with no previous guesses', () => {
    expect(findFirstUnusedReveal('LION', [], 'BEAR')).toBe(false)
  })

  test('requires revealed letters in later guesses at any word length', () => {
    // solution PENGUIN, guess PANTHER: P and N correct (spots 1 and 3),
    // E present, the rest absent
    const guesses = ['PANTHER']
    expect(findFirstUnusedReveal('PENGUIN', guesses, 'PENGUIN')).toBe(false)
    expect(findFirstUnusedReveal('DOLPHIN', guesses, 'PENGUIN')).toEqual(
      'Must use P in position 1'
    )
    expect(findFirstUnusedReveal('PIRANHA', guesses, 'PENGUIN')).toEqual(
      'Must use N in position 3'
    )
    expect(findFirstUnusedReveal('PANDAS', guesses, 'PENGUIN')).toEqual(
      'Guess must contain E'
    )
  })
})
