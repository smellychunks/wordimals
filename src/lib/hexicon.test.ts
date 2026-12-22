import {
  QUEEN_INDEX,
  RANKS,
  checkWord,
  commonWords,
  historyKey,
  isPangram,
  lettersOf,
  makePuzzle,
  pickPuzzle,
  rankIndex,
  scoreOf,
  shuffleOuter,
  totalPoints,
  wordPoints,
} from './hexicon'
import { emptyHistory, recordCompletion } from './history'

const puzzle = makePuzzle('cabinet', 'a', () => 0.5)

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

describe('puzzles', () => {
  test('makePuzzle uses seven different letters with the centre set apart', () => {
    expect(puzzle.center).toBe('a')
    expect(puzzle.outer).toHaveLength(6)
    expect(new Set(lettersOf(puzzle)).size).toBe(7)
    expect([...lettersOf(puzzle)].sort()).toEqual('cabinet'.split('').sort())
  })

  test('shuffleOuter keeps the same letters', () => {
    const s = shuffleOuter(puzzle)
    expect([...s.outer].sort()).toEqual([...puzzle.outer].sort())
    expect(s.center).toBe(puzzle.center)
  })

  test('picked puzzles are well formed', () => {
    const random = seeded(7)
    for (let i = 0; i < 15; i++) {
      const p = pickPuzzle({ history: emptyHistory(), random })
      expect(new Set(lettersOf(p)).size).toBe(7)
      expect(p.pangram).not.toContain('s')
      expect(lettersOf(p).sort()).toEqual(
        Array.from(new Set(p.pangram.split(''))).sort()
      )
      const words = commonWords(p)
      expect(words).toContain(p.pangram)
      expect(words.length).toBeGreaterThanOrEqual(18)
      expect(words.length).toBeLessThanOrEqual(70)
      expect(words.some((w) => isPangram(w, lettersOf(p)))).toBe(true)
    }
  })

  test('avoids the previous pangram and favours unplayed ones', () => {
    const first = pickPuzzle({ history: emptyHistory(), random: () => 0 })
    const second = pickPuzzle({
      history: emptyHistory(),
      previous: first.pangram,
      random: () => 0,
    })
    expect(second.pangram).not.toBe(first.pangram)
    let history = emptyHistory()
    for (let i = 0; i < 3; i++) {
      history = recordCompletion(history, historyKey(first.pangram))
    }
    const random = seeded(11)
    for (let i = 0; i < 25; i++) {
      expect(pickPuzzle({ history, random }).pangram).not.toBe(first.pangram)
    }
  })
})

describe('words and scoring', () => {
  const letters = lettersOf(puzzle)

  test('points', () => {
    expect(wordPoints('beat', letters)).toBe(1)
    expect(wordPoints('cabin', letters)).toBe(5)
    expect(wordPoints('cabinet', letters)).toBe(7 + 7)
  })

  test('checkWord', () => {
    expect(checkWord('Beat', puzzle, [])).toEqual({ word: 'beat' })
    expect(checkWord('bat', puzzle, []).problem).toBe('short')
    expect(checkWord('bear', puzzle, []).problem).toBe('letters')
    expect(checkWord('tent', puzzle, []).problem).toBe('center')
    expect(checkWord('beat', puzzle, ['beat']).problem).toBe('repeat')
    expect(checkWord('abbc', puzzle, []).problem).toBe('unknown')
    // any dictionary word counts, not just everyday ones
    expect(checkWord('tabi', puzzle, []).problem).toBeUndefined()
  })

  test('every accepted word scores, rare or not', () => {
    const common = commonWords(puzzle)
    expect(common).toContain('beat')
    expect(common).not.toContain('tabi')
    expect(scoreOf(puzzle, ['beat', 'cabin'])).toBe(6)
    expect(scoreOf(puzzle, ['beat', 'cabin', 'tabi'])).toBe(7)
  })
})

describe('ranks', () => {
  test('thresholds follow the percentages', () => {
    expect(RANKS).toHaveLength(10)
    expect(rankIndex(0, 100, false)).toBe(0)
    expect(rankIndex(2, 100, false)).toBe(1)
    expect(rankIndex(69, 100, false)).toBe(7)
    expect(rankIndex(70, 100, false)).toBe(8)
    // lots of points from rare words can't reach Queen Bee by themselves
    expect(rankIndex(500, 100, false)).toBe(8)
    expect(rankIndex(100, 100, true)).toBe(QUEEN_INDEX)
  })

  test('totalPoints counts everyday words only', () => {
    const words = commonWords(puzzle)
    expect(totalPoints(puzzle, words)).toBe(
      words.reduce((n, w) => n + wordPoints(w, lettersOf(puzzle)), 0)
    )
  })
})
