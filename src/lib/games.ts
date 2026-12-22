export type Game = 'wordimals' | 'middling' | 'hexicon'

export const GAMES: { id: Game; title: string; blurb: string }[] = [
  { id: 'wordimals', title: 'Wordimals', blurb: 'Guess the animal word' },
  { id: 'middling', title: 'Middling', blurb: 'Find the word in between' },
  { id: 'hexicon', title: 'Hexicon', blurb: 'Make words from seven letters' },
]

export const gameTitle = (game: Game) => GAMES.find((g) => g.id === game)!.title

const isGame = (value: unknown): value is Game =>
  GAMES.some((g) => g.id === value)

// Which game was open last: the URL hash wins (#middling, #hexicon), then storage.
export const loadGame = (): Game => {
  try {
    const hash = window.location.hash.replace('#', '')
    if (isGame(hash)) return hash
    const saved = localStorage.getItem('game')
    return isGame(saved) ? saved : 'wordimals'
  } catch (e) {
    return 'wordimals'
  }
}

export const saveGame = (game: Game) => {
  try {
    localStorage.setItem('game', game)
  } catch (e) {
    // ignore
  }
  try {
    window.history.replaceState(
      null,
      '',
      game === 'wordimals' ? window.location.pathname : `#${game}`
    )
  } catch (e) {
    // ignore
  }
}
