import {
  ANIMALS_BY_LENGTH,
  MAX_WORD_LENGTH,
  MIN_WORD_LENGTH,
  SUPPORTED_LENGTHS,
} from './animals'
import { DICTIONARY } from './dictionary'

describe('animal answers', () => {
  test('supports every length from the min to the max', () => {
    const expected = Array.from(
      { length: MAX_WORD_LENGTH - MIN_WORD_LENGTH + 1 },
      (_, i) => MIN_WORD_LENGTH + i
    )
    expect(SUPPORTED_LENGTHS).toEqual(expected)
  })

  for (const length of SUPPORTED_LENGTHS) {
    describe(`${length}-letter animals`, () => {
      const words = ANIMALS_BY_LENGTH[length]

      test('has enough words to stay fresh', () => {
        expect(words.length).toBeGreaterThanOrEqual(length === 3 ? 20 : 40)
      })

      test('are lowercase letters only', () => {
        for (const w of words) {
          expect(w).toMatch(/^[a-z]+$/)
          expect(w).toHaveLength(length)
        }
      })

      test('are unique', () => {
        expect(new Set(words).size).toEqual(words.length)
      })

      test('are all accepted as guesses', () => {
        for (const w of words) {
          expect(DICTIONARY[length].has(w)).toBe(true)
        }
      })
    })
  }
})

describe('dictionary', () => {
  test('words are lowercase letters of the right length', () => {
    for (const length of SUPPORTED_LENGTHS) {
      for (const w of Array.from(DICTIONARY[length])) {
        expect(w).toMatch(/^[a-z]+$/)
        expect(w).toHaveLength(length)
      }
    }
  })
})

describe('other categories', () => {
  const { BABIES_BY_LENGTH } = require('./babies')
  const { GROUPS_BY_LENGTH } = require('./groups')
  for (const [name, pool] of [
    ['baby animals', BABIES_BY_LENGTH],
    ['animal groups', GROUPS_BY_LENGTH],
  ] as const) {
    test(`${name} cover every length, are unique and are real words`, () => {
      for (const length of SUPPORTED_LENGTHS) {
        const words: string[] = pool[length]
        expect(words.length).toBeGreaterThanOrEqual(length === 3 ? 2 : 5)
        expect(new Set(words).size).toBe(words.length)
        for (const w of words) {
          expect(w).toHaveLength(length)
          expect(DICTIONARY[length].has(w)).toBe(true)
        }
      }
    })
  }
})
