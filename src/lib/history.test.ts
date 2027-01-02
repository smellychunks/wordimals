import {
  emptyHistory,
  loadHistory,
  mergeHistories,
  recordCompletion,
  saveHistory,
  weightFor,
} from './history'

beforeEach(() => localStorage.clear())

test('completions are counted per word, case-insensitively', () => {
  let h = recordCompletion(emptyHistory(), 'TIGER')
  h = recordCompletion(h, 'tiger')
  expect(h.counts).toEqual({ tiger: 2 })
})

test('weights fall with each completion', () => {
  expect(weightFor(0)).toBe(1)
  expect(weightFor(1)).toBeCloseTo(0.2)
  expect(weightFor(2)).toBeCloseTo(0.04)
})

test('merging keeps the larger count for each word', () => {
  const merged = mergeHistories(
    { counts: { lion: 3, bear: 1 } },
    { counts: { lion: 1, wolf: 2 } }
  )
  expect(merged.counts).toEqual({ lion: 3, bear: 1, wolf: 2 })
})

test('saves and loads', () => {
  saveHistory({ counts: { lion: 2 } })
  expect(loadHistory().counts).toEqual({ lion: 2 })
})

test("keeps every game's words", () => {
  const counts = { lion: 1, 'm:market': 2, 'h:cabinet': 3 }
  saveHistory({ counts })
  expect(loadHistory().counts).toEqual(counts)
})

test('upgrades the old played-words list', () => {
  localStorage.setItem('playedWords', JSON.stringify(['lion', 'bear']))
  expect(loadHistory().counts).toEqual({ lion: 1, bear: 1 })
})

test('survives corrupt or hostile storage', () => {
  localStorage.setItem('playedCounts', '{nope')
  expect(loadHistory().counts).toEqual({})
  localStorage.setItem(
    'playedCounts',
    JSON.stringify({ counts: { lion: -1, bear: 'x', 'a b': 3, wolf: 2 } })
  )
  expect(loadHistory().counts).toEqual({ wolf: 2 })
})
