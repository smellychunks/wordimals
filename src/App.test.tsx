import { act, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'

import App from './App'
import { preloadGames } from './components/GameLoader'
import { GAME_TITLE } from './constants/strings'
import { AlertProvider } from './context/AlertContext'
import { loadGameStateFromLocalStorage } from './lib/localStorage'
import { distance } from './lib/middling'
import { secureRandom } from './lib/random'
import { isValidSolution } from './lib/words'

jest.mock('./lib/random', () => ({
  secureRandom: jest.fn(() => Math.random()),
}))

const renderApp = () =>
  render(
    <AlertProvider>
      <App />
    </AlertProvider>
  )

const wordLength = () =>
  Number(screen.getByTestId('grid').getAttribute('data-word-length'))

// Middling and Hexicon load on demand; have them ready so they draw at once
beforeAll(() => preloadGames())

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  ;(window as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(), // deprecated
      removeListener: jest.fn(), // deprecated
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  })
})

afterEach(() => {
  jest.restoreAllMocks()
})

test('renders App component', () => {
  renderApp()
  expect(screen.getByText(GAME_TITLE)).toBeInTheDocument()
})

test('starts with a random animal and a board as wide as the word', () => {
  renderApp()

  const length = wordLength()
  expect(length).toBeGreaterThanOrEqual(4)
  expect(length).toBeLessThanOrEqual(7)

  // 6 rows of empty cells, one per letter
  expect(document.querySelectorAll('.cell-box')).toHaveLength(6 * length)

  const saved = loadGameStateFromLocalStorage()
  expect(saved?.guesses).toEqual([])
  expect(isValidSolution(saved!.solution)).toBe(true)
  expect(saved!.solution).toHaveLength(length)
})

test('resumes a saved round', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'GIRAFFE', guesses: ['PLANETS'] })
  )
  renderApp()

  expect(wordLength()).toBe(7)
  expect(screen.queryByTestId('play-again')).not.toBeInTheDocument()
})

test('ignores a saved round whose answer is not in any pool', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'WHICH', guesses: [] })
  )
  renderApp()

  expect(isValidSolution(loadGameStateFromLocalStorage()!.solution)).toBe(true)
})

test('play again starts a fresh round with a new word', () => {
  // random() = 0 -> a 4-letter word next, and the finished TIGER is 5 letters
  ;(secureRandom as jest.Mock).mockReturnValue(0)
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'TIGER', guesses: ['TABLE', 'TIGER'] })
  )
  renderApp()

  expect(wordLength()).toBe(5)
  fireEvent.click(screen.getByTestId('play-again'))

  expect(wordLength()).toBe(4)
  expect(document.querySelectorAll('.cell-box')).toHaveLength(6 * 4)
  expect(screen.queryByTestId('play-again')).not.toBeInTheDocument()

  const saved = loadGameStateFromLocalStorage()!
  expect(saved.guesses).toEqual([])
  expect(saved.solution).toHaveLength(4)
  expect(isValidSolution(saved.solution)).toBe(true)
})

test('play again also appears after a lost round', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({
      solution: 'LION',
      guesses: ['BEAR', 'WOLF', 'DEER', 'DUCK', 'FROG', 'TOAD'],
    })
  )
  renderApp()

  expect(screen.getByTestId('play-again')).toBeInTheDocument()
})

test('no play again button while a round is in progress', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'LION', guesses: ['BEAR'] })
  )
  renderApp()

  expect(screen.queryByTestId('play-again')).not.toBeInTheDocument()
})

test('settings: new game asks for confirmation first', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'LION', guesses: ['BEAR'] })
  )
  renderApp()

  fireEvent.click(screen.getByLabelText('Settings'))
  fireEvent.click(screen.getByText('New game'))
  // still the same round until confirmed
  expect(loadGameStateFromLocalStorage()!.guesses).toEqual(['BEAR'])
  expect(screen.getByText(/current round will be dropped/)).toBeInTheDocument()

  fireEvent.click(
    screen.getByText('New game', { selector: 'button.bg-green-600' })
  )
  expect(loadGameStateFromLocalStorage()!.guesses).toEqual([])
})

test('settings: theme follows the choice and can be forced dark', () => {
  renderApp()
  expect(document.documentElement.classList.contains('dark')).toBe(false)

  fireEvent.click(screen.getByLabelText('Settings'))
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  expect(localStorage.getItem('themeMode')).toBe('dark')
})

test('settings: category toggles are saved and one always stays on', () => {
  renderApp()
  fireEvent.click(screen.getByLabelText('Settings'))
  const toggle = (label: string) =>
    screen
      .getByText(label)
      .closest('.flex.justify-between')!
      .querySelector('.cursor-pointer') as HTMLElement

  fireEvent.click(toggle('Baby animals'))
  expect(JSON.parse(localStorage.getItem('categories')!)).toEqual([
    'animals',
    'babies',
  ])
  fireEvent.click(toggle('Animals'))
  fireEvent.click(toggle('Baby animals'))
  // the last remaining category cannot be switched off
  expect(JSON.parse(localStorage.getItem('categories')!)).toEqual(['babies'])
})

test('typing in the name box does not enter letters into the game', () => {
  ;(window as any).__WORDIMALS_API__ = {
    getConfig: async () => ({ historyMode: 'profile' }),
    syncHistory: async (name: string) => ({ name, counts: {} }),
  }
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'LION', guesses: [] })
  )
  renderApp()
  return screen.findByPlaceholderText('Enter name').then((input) => {
    fireEvent.keyUp(input, { key: 'a', code: 'KeyA' })
    fireEvent.keyUp(input, { key: 'Enter', code: 'Enter' })
    expect(loadGameStateFromLocalStorage()!.guesses).toEqual([])
    delete (window as any).__WORDIMALS_API__
  })
})

test('classic mode: toggle redraws a fresh round and keeps its own stats', () => {
  renderApp()
  fireEvent.click(screen.getByLabelText('Settings'))
  const row = screen
    .getByText('Classic Wordle')
    .closest('.flex.justify-between')!
  fireEvent.click(row.querySelector('.cursor-pointer') as HTMLElement)
  const saved = loadGameStateFromLocalStorage()!
  expect(saved.classic).toBe(true)
  expect(saved.solution).toHaveLength(5)
  expect(localStorage.getItem('classicMode')).toBe('1')
})

test('resumes a saved classic round with classic validation', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'WHICH', guesses: [], classic: true })
  )
  renderApp()
  expect(wordLength()).toBe(5)
  expect(loadGameStateFromLocalStorage()!.solution).toBe('WHICH')
})

test('no transfer-stats button any more', () => {
  renderApp()
  fireEvent.click(screen.getByLabelText('Statistics'))
  expect(screen.queryByText(/transfer/i)).not.toBeInTheDocument()
})

test('a key acts once, when the finger lands', () => {
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'LION', guesses: ['BEAR'] })
  )
  renderApp()
  const filled = () =>
    Array.from(document.querySelectorAll('.cell-fill-animation'))
      .map((c) => c.textContent)
      .join('')
  const key = screen.getByLabelText('L')
  fireEvent.pointerDown(key)
  expect(filled()).toBe('L')
  fireEvent.click(key, { detail: 1 }) // the click that follows a tap
  expect(filled()).toBe('L')
  fireEvent.click(key) // a screen reader's click, with no tap before it
  expect(filled()).toBe('LL')
})

test('damaged stats and rounds do not stop the app from opening', () => {
  localStorage.setItem('gameStats', '{"totalGames":3}')
  localStorage.setItem(
    'gameState',
    JSON.stringify({ solution: 'LION', guesses: [null, 7] })
  )
  renderApp()
  fireEvent.click(screen.getByLabelText('Statistics'))
  expect(screen.getByText('Statistics')).toBeInTheDocument()
})

describe('server sync', () => {
  const wait = () => act(async () => void (await Promise.resolve()))
  afterEach(() => {
    delete (window as any).__WORDIMALS_API__
  })

  test('an unplayed round stays put unless its word was already played', async () => {
    const open = async (counts: Record<string, number>) => {
      localStorage.clear()
      localStorage.setItem('profileName', 'Ann')
      localStorage.setItem(
        'gameState',
        JSON.stringify({ solution: 'LION', guesses: [] })
      )
      ;(window as any).__WORDIMALS_API__ = {
        getConfig: async () => ({ historyMode: 'profile' }),
        syncHistory: async (name: string) => ({ name, counts }),
      }
      const view = renderApp()
      await wait()
      await wait()
      const { solution } = loadGameStateFromLocalStorage()!
      view.unmount()
      return solution
    }
    expect(await open({ bear: 1 })).toBe('LION')
    expect(await open({ lion: 1 })).not.toBe('LION')
  })

  test('sends missed rounds once the server is back', async () => {
    const syncHistory = jest.fn().mockRejectedValue(new Error('offline'))
    ;(window as any).__WORDIMALS_API__ = {
      getConfig: async () => {
        throw new Error('offline')
      },
      syncHistory,
    }
    localStorage.setItem('historyMode', 'profile') // from an earlier launch
    localStorage.setItem('profileName', 'Ann')
    localStorage.setItem('playedCounts', '{"counts":{"lion":1}}')
    renderApp()
    await wait()
    await wait()
    expect(syncHistory).toHaveBeenCalledTimes(1)
    syncHistory.mockImplementation(async (name, counts) => ({ name, counts }))
    fireEvent(window, new Event('online'))
    await wait()
    expect(syncHistory).toHaveBeenCalledTimes(2)
    expect(syncHistory.mock.calls[1][1]).toEqual({ lion: 1 })
    // nothing left to send
    fireEvent(window, new Event('online'))
    expect(syncHistory).toHaveBeenCalledTimes(2)
  })
})

describe('Middling', () => {
  const ANSWER = 'market'
  const seed = (guesses: string[] = []) => {
    localStorage.setItem('game', 'middling')
    localStorage.setItem('middlingInfoSeen', '1')
    localStorage.setItem(
      'middlingState',
      JSON.stringify({
        v: 3,
        puzzle: { answer: ANSWER, lower: 'apple', upper: 'zebra' },
        guesses,
      })
    )
  }
  const guess = (word: string) => {
    word.split('').forEach((ch) => fireEvent.keyUp(window, { key: ch }))
    fireEvent.keyUp(window, { key: 'Enter', code: 'Enter' })
  }

  test('switching games from settings', () => {
    renderApp()
    fireEvent.click(screen.getByLabelText('Settings'))
    fireEvent.click(screen.getByRole('radio', { name: 'Middling' }))
    expect(screen.getByTestId('bar-lower')).toBeInTheDocument()
    expect(localStorage.getItem('game')).toBe('middling')
    // the animal-only settings are hidden here
    expect(screen.queryByText('Classic Wordle')).not.toBeInTheDocument()
  })

  test('the title menu switches games too', () => {
    renderApp()
    fireEvent.click(screen.getByLabelText('Switch game'))
    fireEvent.click(screen.getByRole('option', { name: /Middling/ }))
    expect(screen.getByTestId('bar-upper')).toBeInTheDocument()
    // uses the on-screen keyboard, not a text input
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  test('shows the two bounds, starting at exactly 10,000', () => {
    seed()
    renderApp()
    const lower = screen.getByTestId('bar-lower')
    expect(lower).toHaveTextContent('apple')
    expect(lower).toHaveTextContent('10,000')
    expect(lower).toHaveTextContent('alphabetically before')
    expect(screen.getByTestId('bar-upper')).toHaveTextContent(
      'alphabetically after'
    )
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '10 guesses remaining'
    )
  })

  test('typing shows letters in the middle box; backspace works', () => {
    seed()
    renderApp()
    'lemx'.split('').forEach((ch) => fireEvent.keyUp(window, { key: ch }))
    expect(screen.getByTestId('middle-box')).toHaveTextContent('lemx')
    fireEvent.keyUp(window, { key: 'Backspace', code: 'Backspace' })
    expect(screen.getByTestId('middle-box')).toHaveTextContent('lem')
  })

  test('a guess tightens the nearest bound and no history list is shown', () => {
    seed()
    renderApp()
    guess('lemon')
    const lower = screen.getByTestId('bar-lower')
    expect(lower).toHaveTextContent('lemon')
    expect(lower).toHaveTextContent(distance('lemon', ANSWER).toLocaleString())
    expect(screen.getByTestId('bar-upper')).toHaveTextContent('zebra')
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '9 guesses remaining'
    )
    // a worse guess changes no bar but still costs a turn
    guess('ant')
    expect(screen.getByTestId('bar-lower')).toHaveTextContent('lemon')
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '8 guesses remaining'
    )
  })

  test('refuses unknown, repeated and short guesses without using a turn', () => {
    seed(['lemon'])
    renderApp()
    const clear = (n: number) => {
      for (let i = 0; i < n; i++) {
        fireEvent.keyUp(window, { key: 'Backspace', code: 'Backspace' })
      }
    }
    guess('zzzxqq')
    clear(6)
    guess('lemon')
    clear(5)
    guess('ab')
    expect(screen.getByTestId('middle-box')).toHaveTextContent('ab')
    clear(2)
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '9 guesses remaining'
    )
  })

  test('rude words are accepted as guesses', () => {
    seed()
    renderApp()
    guess('butt')
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '9 guesses remaining'
    )
  })

  test('winning records Middling stats only, and its own history key', () => {
    seed(['lemon'])
    renderApp()
    guess(ANSWER)
    expect(screen.getByTestId('middle-box')).toHaveTextContent('Found in 2')
    const mid = JSON.parse(localStorage.getItem('gameStatsMiddling')!)
    expect(mid.totalGames).toBe(1)
    expect(mid.winDistribution).toHaveLength(10)
    expect(mid.winDistribution[1]).toBe(1)
    expect(JSON.parse(localStorage.getItem('gameStats')!).totalGames).toBe(0)
    const history = JSON.parse(localStorage.getItem('playedCounts')!)
    expect(history.counts).toEqual({ ['m:' + ANSWER]: 1 })
    // play again draws a new puzzle
    fireEvent.click(screen.getByTestId('play-again'))
    expect(screen.getByTestId('middle-box')).toHaveTextContent(
      '10 guesses remaining'
    )
    expect(JSON.parse(localStorage.getItem('middlingState')!).guesses).toEqual(
      []
    )
  })

  test('finished rounds can list every guess with its distance', () => {
    seed(['lemon', 'zoo'])
    renderApp()
    expect(screen.queryByTestId('toggle-guesses')).not.toBeInTheDocument()
    guess(ANSWER)
    expect(screen.queryByTestId('guess-list')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('toggle-guesses'))
    const rows = screen.getAllByTestId('guess-row')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('lemon')
    expect(rows[0]).toHaveTextContent(
      distance('lemon', ANSWER).toLocaleString()
    )
    expect(rows[0]).toHaveTextContent('alphabetically before')
    expect(rows[1]).toHaveTextContent('alphabetically after')
    expect(rows[2]).toHaveTextContent('Correct')
    fireEvent.click(screen.getByTestId('toggle-guesses'))
    expect(screen.queryByTestId('guess-list')).not.toBeInTheDocument()
  })

  test('using all ten guesses loses and reveals the answer', () => {
    seed(['ant', 'bat', 'cat', 'dog', 'eel', 'fox', 'gnu', 'hen', 'ibis'])
    renderApp()
    guess('zoo')
    const box = screen.getByTestId('middle-box')
    expect(box).toHaveTextContent('Out of guesses')
    expect(box).toHaveTextContent(ANSWER)
    const mid = JSON.parse(localStorage.getItem('gameStatsMiddling')!)
    expect(mid.gamesFailed).toBe(1)
  })

  test('an old-format saved round is discarded', () => {
    seed()
    localStorage.setItem(
      'middlingState',
      JSON.stringify({
        puzzle: { answer: 'abandon', lower: 'a', upper: 'zzzzz' },
        guesses: [],
      })
    )
    renderApp()
    expect(screen.getByTestId('bar-lower')).not.toHaveTextContent('zzzzz')
    expect(JSON.parse(localStorage.getItem('middlingState')!).v).toBe(3)
  })

  test('the Wordimals round is untouched while Middling is open', () => {
    localStorage.setItem(
      'gameState',
      JSON.stringify({ solution: 'LION', guesses: ['BEAR'] })
    )
    seed()
    renderApp()
    guess('lemon')
    expect(loadGameStateFromLocalStorage()!.guesses).toEqual(['BEAR'])
  })
})

describe('Hexicon', () => {
  beforeEach(() => {
    // earlier tests pin the random source; this one wants a real shuffle
    ;(secureRandom as jest.Mock).mockImplementation(() => Math.random())
  })

  const seed = (found: string[] = [], over = false) => {
    localStorage.setItem('game', 'hexicon')
    localStorage.setItem('hexiconInfoSeen', '1')
    localStorage.setItem(
      'hexiconState',
      JSON.stringify({
        v: 1,
        puzzle: {
          pangram: 'cabinet',
          center: 'a',
          outer: ['c', 'b', 'i', 'n', 'e', 't'],
        },
        found,
        over,
      })
    )
  }
  const word = (w: string) => {
    w.split('').forEach((ch) =>
      fireEvent.keyUp(window, { key: ch, code: 'Key' + ch })
    )
    fireEvent.keyUp(window, { key: 'Enter', code: 'Enter' })
  }

  test('the title menu switches to Hexicon', () => {
    localStorage.setItem('hexiconInfoSeen', '1')
    renderApp()
    fireEvent.click(screen.getByLabelText('Switch game'))
    fireEvent.click(screen.getByRole('option', { name: /Hexicon/ }))
    expect(screen.getByTestId('hex-center')).toBeInTheDocument()
    expect(screen.getAllByTestId('hex-outer')).toHaveLength(6)
    expect(localStorage.getItem('game')).toBe('hexicon')
  })

  test('tapping letters and Enter scores a word', () => {
    seed()
    renderApp()
    expect(screen.getByTestId('rank-name')).toHaveTextContent('Beginner')
    for (const ch of ['B', 'E', 'A', 'T']) {
      fireEvent.click(screen.getByLabelText(`Letter ${ch}`))
    }
    expect(screen.getByTestId('typed-word')).toHaveTextContent('beat')
    fireEvent.click(screen.getByTestId('hex-enter'))
    expect(screen.getByTestId('score')).toHaveTextContent('1 point')
    expect(screen.getByTestId('found-summary')).toHaveTextContent('1 word')
    expect(screen.getByTestId('typed-word')).not.toHaveTextContent('beat')
  })

  test('typing works and scoring uses word length and pangram bonus', () => {
    seed()
    renderApp()
    word('cabin')
    expect(screen.getByTestId('score')).toHaveTextContent('5 points')
    word('cabinet')
    expect(screen.getByTestId('score')).toHaveTextContent('19 points')
  })

  test('rare dictionary words are accepted and score', () => {
    seed()
    renderApp()
    word('tabi')
    expect(screen.getByTestId('score')).toHaveTextContent('1 point')
    expect(screen.getByTestId('found-summary')).toHaveTextContent('1 word')
  })

  test('refused words cost nothing', () => {
    seed(['beat'])
    renderApp()
    word('tent') // no centre letter
    word('bear') // r isn't in the puzzle
    word('beat') // already found
    word('abbc') // not a word
    expect(screen.getByTestId('score')).toHaveTextContent('1 point')
    expect(screen.getByTestId('found-summary')).toHaveTextContent('1 word')
  })

  test('delete and shuffle', () => {
    seed()
    renderApp()
    word('be')
    fireEvent.keyUp(window, { key: 'Backspace', code: 'Backspace' })
    expect(screen.getByTestId('typed-word')).toHaveTextContent('b')
    const letters = () =>
      screen
        .getAllByTestId('hex-outer')
        .map((e) => e.textContent)
        .sort()
        .join('')
    const before = letters()
    fireEvent.click(screen.getByTestId('hex-shuffle'))
    expect(letters()).toBe(before)
    expect(screen.getByTestId('hex-center')).toHaveTextContent('a')
  })

  test('a found word gets praise and appears in the full list', async () => {
    seed()
    renderApp()
    word('cabin')
    expect(await screen.findByText('Nice! +5')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('found-summary'))
    expect(screen.getByTestId('found-list')).toHaveTextContent('cabin')
  })

  test('the word list shows words in order with running scores and ranks', () => {
    seed()
    renderApp()
    word('cabin')
    word('beat')
    fireEvent.click(screen.getByTestId('found-summary'))
    const rows = screen.getAllByTestId('found-word')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('cabin+55')
    expect(rows[1]).toHaveTextContent('beat+16')
    // only ranks already reached are listed
    expect(screen.getAllByTestId('rank-row').length).toBeLessThan(5)
    expect(screen.getAllByTestId('rank-row')[0]).toHaveTextContent('Beginner')
    expect(screen.getByTestId('bar-score')).toHaveTextContent('2 words')
  })

  test('give up asks first and can be cancelled', () => {
    seed(['beat'])
    renderApp()
    fireEvent.click(screen.getByTestId('reveal'))
    fireEvent.click(screen.getByTestId('reveal-cancel'))
    expect(screen.queryByTestId('all-words')).not.toBeInTheDocument()
    expect(screen.getByTestId('hex-center')).toBeInTheDocument()
  })

  test('giving up reveals the words and records the round', () => {
    seed(['beat'])
    renderApp()
    fireEvent.click(screen.getByTestId('reveal'))
    fireEvent.click(screen.getByTestId('reveal-confirm'))
    const all = screen.getByTestId('all-words')
    expect(all).toHaveTextContent('cabinet')
    expect(screen.getByTestId('round-over')).toHaveTextContent(
      /of \d+ everyday/
    )
    expect(screen.queryByTestId('hex-center')).not.toBeInTheDocument()
    expect(screen.getAllByTestId('found-word').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('word-missed').length).toBeGreaterThan(0)
    const stats = JSON.parse(localStorage.getItem('gameStatsHexicon')!)
    expect(stats.totalGames).toBe(1)
    expect(stats.gamesFailed).toBe(1)
    expect(stats.winDistribution).toHaveLength(10)
    expect(stats.winDistribution[0]).toBe(1)
    expect(JSON.parse(localStorage.getItem('gameStats')!).totalGames).toBe(0)
    expect(JSON.parse(localStorage.getItem('playedCounts')!).counts).toEqual({
      'h:cabinet': 1,
    })
    // play again draws a new puzzle
    fireEvent.click(screen.getByTestId('play-again'))
    expect(screen.queryByTestId('all-words')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('hexiconState')!).found).toEqual([])
  })

  test('an old or broken saved round is replaced', () => {
    localStorage.setItem('game', 'hexicon')
    localStorage.setItem('hexiconInfoSeen', '1')
    localStorage.setItem('hexiconState', '{"v":0}')
    renderApp()
    expect(screen.getAllByTestId('hex-outer')).toHaveLength(6)
    expect(JSON.parse(localStorage.getItem('hexiconState')!).v).toBe(1)
  })
})
