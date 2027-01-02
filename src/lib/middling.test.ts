import { coreDictionary, dictionary } from '../constants/fullDictionary'
import { ANSWERS, STARTERS } from '../constants/middling'
import { emptyHistory, recordCompletion } from './history'
import {
  MAX_ANSWER_BIN,
  START_DISTANCE,
  START_TOLERANCE,
  barLook,
  binCounts,
  checkGuess,
  clueFor,
  currentBounds,
  distance,
  eligibleAnswers,
  historyKey,
  isCentered,
  isDictionaryWord,
  makePuzzle,
  pickPuzzle,
  positionOf,
} from './middling'

describe('dictionary', () => {
  test('the core list is a sorted subset without the SCOWL additions', () => {
    const c = coreDictionary()
    const full = new Set(dictionary())
    expect(c.length).toBe(271993)
    for (let i = 0; i < c.length; i++) {
      if (!full.has(c[i])) throw new Error(`not in dictionary: ${c[i]}`)
      if (i > 0 && c[i - 1] >= c[i]) throw new Error(`order at ${c[i]}`)
    }
  })

  test('is large, sorted, unique and lowercase', () => {
    const d = dictionary()
    expect(d.length).toBeGreaterThan(430000)
    for (let i = 0; i < d.length; i++) {
      if (!/^[a-z]{3,15}$/.test(d[i])) throw new Error(`bad word ${d[i]}`)
      if (i > 0 && d[i - 1] >= d[i]) throw new Error(`order at ${d[i]}`)
    }
  })

  test('rude words are valid guesses but racial slurs are left out', () => {
    expect(isDictionaryWord('butt')).toBe(true)
    expect(isDictionaryWord('damn')).toBe(true)
    expect(isDictionaryWord('hell')).toBe(true)
    expect(isDictionaryWord('nigger')).toBe(false)
    // ordinary words that merely double as slurs stay in
    expect(isDictionaryWord('cracker')).toBe(true)
  })

  test('positions and lookups', () => {
    const d = dictionary()
    expect(positionOf(d[0])).toBe(0)
    expect(positionOf(d[12345])).toBe(12345)
    expect(isDictionaryWord('walked')).toBe(true)
    expect(isDictionaryWord('philosophy')).toBe(true)
    expect(isDictionaryWord('qqqq')).toBe(false)
  })
})

describe('word lists', () => {
  test('answers and starters are sorted, unique and in the dictionary', () => {
    for (const list of [ANSWERS, STARTERS]) {
      expect([...list].sort()).toEqual(list)
      expect(new Set(list).size).toBe(list.length)
      for (const w of list) {
        expect(w).toMatch(/^[a-z]{3,9}$/)
        expect(isDictionaryWord(w)).toBe(true)
      }
    }
    expect(STARTERS.length).toBeGreaterThan(ANSWERS.length)
    for (const w of ANSWERS) expect(STARTERS).toContain(w)
  })

  test('profanity is never an answer or a starting word', () => {
    for (const w of ['butt', 'ass', 'damn', 'hell', 'shit', 'crap']) {
      expect(ANSWERS).not.toContain(w)
      expect(STARTERS).not.toContain(w)
    }
  })

  test('suffixed forms of other words are not answers', () => {
    expect(ANSWERS).not.toContain('simplest')
  })

  test('plenty of answers can start a round', () => {
    expect(eligibleAnswers().length).toBeGreaterThan(500)
  })
})

describe('distance and clues', () => {
  test('distance counts dictionary positions', () => {
    const d = dictionary()
    expect(distance(d[100], d[100])).toBe(0)
    expect(distance(d[100], d[101])).toBe(1)
    expect(distance(d[100], d[600])).toBe(500)
    expect(distance(d[600], d[100])).toBe(500)
  })

  test('clueFor points toward the answer', () => {
    expect(clueFor('apple', 'market')).toMatchObject({ direction: 'after' })
    expect(clueFor('zebra', 'market')).toMatchObject({ direction: 'before' })
    expect(clueFor('market', 'market')).toEqual({
      guess: 'market',
      direction: 'correct',
      distance: 0,
    })
    expect(clueFor('apple', 'market').distance).toBe(
      positionOf('market') - positionOf('apple')
    )
  })
})

describe('checkGuess', () => {
  test('accepts any dictionary word, in any case', () => {
    expect(checkGuess('Walked', [])).toEqual({ word: 'walked' })
    expect(checkGuess('philosophy', [])).toEqual({ word: 'philosophy' })
  })

  test('refuses bad guesses', () => {
    expect(checkGuess('', []).problem).toBe('short')
    expect(checkGuess('  ', []).problem).toBe('short')
    expect(checkGuess('it', []).problem).toBe('short')
    expect(checkGuess('a'.repeat(16), []).problem).toBe('long')
    expect(checkGuess('ab1', []).problem).toBe('letters')
    expect(checkGuess('zzzxqq', []).problem).toBe('unknown')
    expect(checkGuess('horse', ['horse']).problem).toBe('repeat')
  })
})

describe('puzzles', () => {
  test('starting words are about 10,000 dictionary words away on each side', () => {
    for (const answer of eligibleAnswers().filter((_, i) => i % 7 === 0)) {
      const p = makePuzzle(answer)
      expect(p.lower < answer && answer < p.upper).toBe(true)
      expect(
        Math.abs(distance(p.lower, answer) - START_DISTANCE)
      ).toBeLessThanOrEqual(START_TOLERANCE)
      expect(
        Math.abs(distance(p.upper, answer) - START_DISTANCE)
      ).toBeLessThanOrEqual(START_TOLERANCE)
      expect(STARTERS).toContain(p.lower)
      expect(STARTERS).toContain(p.upper)
    }
  })

  test('two-letter histogram adds up to the dictionary', () => {
    const counts = binCounts()
    let sum = 0
    counts.forEach((n) => (sum += n))
    expect(sum).toBe(dictionary().length)
    expect(counts.get('un')).toBe(
      dictionary().filter((w) => w.startsWith('un')).length
    )
  })

  test('secrets sit near the middle bin and never in a huge one', () => {
    const answers = eligibleAnswers()
    expect(answers.length).toBeGreaterThan(550)
    for (const answer of answers) {
      if (!isCentered(makePuzzle(answer))) throw new Error(answer)
      const bin = binCounts().get(answer.slice(0, 2)) || 0
      if (bin > MAX_ANSWER_BIN) throw new Error(`${answer}: ${bin}`)
    }
    expect(answers.some((w) => /^(un|co|re|pr)/.test(w))).toBe(false)
  })

  test('currentBounds tightens with each guess on the right side', () => {
    const p = { answer: 'market', lower: 'apple', upper: 'zebra' }
    expect(currentBounds(p, [])).toEqual({ lower: 'apple', upper: 'zebra' })
    expect(currentBounds(p, ['lemon', 'table', 'cat'])).toEqual({
      lower: 'lemon',
      upper: 'table',
    })
    expect(currentBounds(p, ['market'])).toEqual({
      lower: 'apple',
      upper: 'zebra',
    })
  })

  test('pickPuzzle avoids the previous word and favours unplayed words', () => {
    const answers = eligibleAnswers()
    expect(
      pickPuzzle({
        history: emptyHistory(),
        previous: answers[0],
        random: () => 0,
      }).answer
    ).not.toBe(answers[0])
    let history = emptyHistory()
    for (const w of answers.slice(0, answers.length - 1)) {
      for (let i = 0; i < 3; i++) {
        history = recordCompletion(history, historyKey(w))
      }
    }
    const picks = new Set<string>()
    for (let i = 0; i < 20; i++) {
      picks.add(pickPuzzle({ history, random: () => 0.5 }).answer)
    }
    expect(picks.size).toBe(1)
  })
})

describe('barLook', () => {
  test('a starting-distance word gives an empty red bar, a near one a full green bar', () => {
    const far = barLook(10000)
    const mid = barLook(150)
    const near = barLook(1)
    expect(far.fill).toBe(0)
    expect(far.heat).toBe(0)
    expect(near.fill).toBe(1)
    expect(near.heat).toBe(1)
    expect(mid.fill).toBeGreaterThan(far.fill)
    expect(mid.fill).toBeLessThan(near.fill)
    expect(mid.heat).toBeGreaterThan(far.heat)
    expect(mid.heat).toBeLessThan(near.heat)
  })
})

test('the starting words are in alphabetical order, as the search needs', () => {
  expect([...STARTERS].sort()).toEqual(STARTERS)
})
