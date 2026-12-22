import { getGuessStatuses } from './statuses'

const mockSolutionGetter = jest.fn()

beforeEach(() => {
  jest.mock('./words', () => ({
    ...jest.requireActual('./words'),
    get solution() {
      return mockSolutionGetter()
    },
  }))
})

describe('getGuessStatuses', () => {
  test('guess statuses', () => {
    expect(getGuessStatuses('ABCDE', 'EDCBA')).toEqual([
      'present',
      'present',
      'correct',
      'present',
      'present',
    ])
    expect(getGuessStatuses('ABCDE', 'VWXYZ')).toEqual([
      'absent',
      'absent',
      'absent',
      'absent',
      'absent',
    ])
    expect(getGuessStatuses('ABCDE', 'ABCDE')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ])

    // https://github.com/cwackerfuss/react-wordle/issues/456
    expect(getGuessStatuses('BOSSY', 'SASSY')).toEqual([
      'absent',
      'absent',
      'correct',
      'correct',
      'correct',
    ])
  })
})

describe('getGuessStatuses at other word lengths', () => {
  test('4 letters, with a duplicate letter in the guess', () => {
    // the second E is not in BEAR a second time
    expect(getGuessStatuses('BEAR', 'BEER')).toEqual([
      'correct',
      'correct',
      'absent',
      'correct',
    ])
  })

  test('7 letters, with duplicates in both words', () => {
    expect(getGuessStatuses('PENGUIN', 'INNINGS')).toEqual([
      'present',
      'present',
      'correct',
      'absent',
      'absent',
      'present',
      'absent',
    ])
  })
})
