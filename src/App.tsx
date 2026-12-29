import './App.css'

import { default as GraphemeSplitter } from 'grapheme-splitter'
import { useCallback, useEffect, useRef, useState } from 'react'

import { PlayAgainButton } from './components/PlayAgainButton'
import { AlertContainer } from './components/alerts/AlertContainer'
import { Grid } from './components/grid/Grid'
import { HexiconBoard } from './components/hexicon/HexiconBoard'
import { Keyboard } from './components/keyboard/Keyboard'
import { MiddlingBoard } from './components/middling/MiddlingBoard'
import { InfoModal } from './components/modals/InfoModal'
import { ProfileModal } from './components/modals/ProfileModal'
import { SettingsModal } from './components/modals/SettingsModal'
import { StatsModal } from './components/modals/StatsModal'
import { Navbar } from './components/navbar/Navbar'
import { CATEGORIES, Category, categoryOf } from './constants/pools'
import {
  DISCOURAGE_INAPP_BROWSERS,
  LONG_ALERT_TIME_MS,
  MAX_CHALLENGES,
  REVEAL_TIME_MS,
  WELCOME_INFO_MODAL_MS,
} from './constants/settings'
import {
  CORRECT_WORD_MESSAGE,
  DISCOURAGE_INAPP_BROWSER_TEXT,
  GAME_COPIED_MESSAGE,
  HARD_MODE_ALERT_MESSAGE,
  NOT_ENOUGH_LETTERS_MESSAGE,
  SHARE_FAILURE_TEXT,
  WIN_MESSAGES,
  WORD_NOT_FOUND_MESSAGE,
} from './constants/strings'
import { useAlert } from './context/AlertContext'
import { HistoryMode, getApi } from './lib/api'
import { isInAppBrowser } from './lib/browser'
import { Game, loadGame, saveGame } from './lib/games'
import {
  GENIUS_INDEX,
  RANKS,
  historyKey as hexiconHistoryKey,
} from './lib/hexicon'
import {
  History,
  loadHistory,
  mergeHistories,
  recordCompletion,
  saveHistory,
} from './lib/history'
import {
  getStoredIsHighContrastMode,
  loadGameStateFromLocalStorage,
  saveGameStateToLocalStorage,
  setStoredIsHighContrastMode,
} from './lib/localStorage'
import { historyKey } from './lib/middling'
import {
  LengthRange,
  ThemeMode,
  loadCategories,
  loadClassicMode,
  loadLengthRange,
  loadProfileName,
  loadProfileSkipped,
  loadThemeMode,
  saveCategories,
  saveClassicMode,
  saveLengthRange,
  saveProfileName,
  saveProfileSkipped,
  saveThemeMode,
} from './lib/preferences'
import { sameProfile } from './lib/profile'
import {
  AllStats,
  addStatsForCompletedGame,
  cleanStats,
  loadAllStats,
  mergeAllStats,
  saveAllStats,
} from './lib/stats'
import { HexiconResult, useHexicon } from './lib/useHexicon'
import { MiddlingResult, useMiddling } from './lib/useMiddling'
import {
  findFirstUnusedReveal,
  isValidSolution,
  isWinningWord,
  isWordInWordList,
  pickNewSolution,
  unicodeLength,
} from './lib/words'

// Resume the saved round if there is one, otherwise start a fresh one.
const loadInitialGame = () => {
  const saved = loadGameStateFromLocalStorage()
  if (
    saved &&
    typeof saved.solution === 'string' &&
    Array.isArray(saved.guesses) &&
    isValidSolution(saved.solution, !!saved.classic)
  ) {
    return {
      solution: saved.solution,
      guesses: saved.guesses,
      classic: !!saved.classic,
      isNew: false,
    }
  }
  const classic = loadClassicMode()
  return {
    solution: pickNewSolution({
      categories: loadCategories(),
      lengths: loadLengthRange(),
      classic,
      history: loadHistory(),
    }),
    guesses: [] as string[],
    classic,
    isNew: true,
  }
}

function App() {
  const {
    showError: showErrorAlert,
    showSuccess: showSuccessAlert,
    hideAll: hideAllAlerts,
  } = useAlert()
  const [initialGame] = useState(loadInitialGame)
  const [game, setGameState] = useState<Game>(loadGame)
  const [solution, setSolution] = useState(initialGame.solution)
  const [guesses, setGuesses] = useState<string[]>(initialGame.guesses)
  const [currentGuess, setCurrentGuess] = useState('')
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false)
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false)
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)
  const [currentRowClass, setCurrentRowClass] = useState('')
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode)
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )
  const isDarkMode =
    themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark)
  const [categories, setCategories] = useState<Category[]>(loadCategories)
  const [lengthRange, setLengthRange] = useState<LengthRange>(loadLengthRange)
  // the setting (applies to the next round) vs. the mode of the round on screen
  const [classicMode, setClassicMode] = useState(loadClassicMode)
  const [classicGame, setClassicGame] = useState(initialGame.classic)
  const [history, setHistory] = useState<History>(loadHistory)
  const [historyMode, setHistoryMode] = useState<HistoryMode | null>(null)
  const [profileName, setProfileName] = useState(loadProfileName)
  const [profileSkipped, setProfileSkipped] = useState(loadProfileSkipped)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [isHighContrastMode, setIsHighContrastMode] = useState(
    getStoredIsHighContrastMode()
  )
  const [isRevealing, setIsRevealing] = useState(false)

  const isGameWon = guesses.includes(solution)
  const isGameLost = !isGameWon && guesses.length >= MAX_CHALLENGES
  const isGameOver = isGameWon || isGameLost

  const [allStats, setAllStats] = useState<AllStats>(loadAllStats)
  const statsMode =
    game === 'middling'
      ? 'middling'
      : game === 'hexicon'
      ? 'hexicon'
      : classicGame
      ? 'classic'
      : 'animals'
  const stats = allStats[statsMode]

  const [isHardMode, setIsHardMode] = useState(
    localStorage.getItem('gameMode')
      ? localStorage.getItem('gameMode') === 'hard'
      : false
  )

  const isFirstVisit = initialGame.isNew
  useEffect(() => {
    // first time here (no saved round): show the how-to modal
    if (isFirstVisit) {
      const timer = setTimeout(() => {
        setIsInfoModalOpen(true)
      }, WELCOME_INFO_MODAL_MS)
      return () => clearTimeout(timer)
    }
  }, [isFirstVisit])

  useEffect(() => {
    DISCOURAGE_INAPP_BROWSERS &&
      isInAppBrowser() &&
      showErrorAlert(DISCOURAGE_INAPP_BROWSER_TEXT, {
        persist: false,
        durationMs: 7000,
      })
  }, [showErrorAlert])

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches)
    setSystemPrefersDark(query.matches)
    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode)
    document.documentElement.classList.toggle(
      'high-contrast',
      isHighContrastMode
    )
    // keep the browser chrome on the phone matching the page
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDarkMode ? '#0f172a' : '#ffffff')
  }, [isDarkMode, isHighContrastMode])

  const handleThemeMode = (mode: ThemeMode) => {
    setThemeMode(mode)
    saveThemeMode(mode)
  }

  const handleHardMode = (isHard: boolean) => {
    if (guesses.length === 0 || localStorage.getItem('gameMode') === 'hard') {
      setIsHardMode(isHard)
      localStorage.setItem('gameMode', isHard ? 'hard' : 'normal')
    } else {
      showErrorAlert(HARD_MODE_ALERT_MESSAGE)
    }
  }

  const handleHighContrastMode = (isHighContrast: boolean) => {
    setIsHighContrastMode(isHighContrast)
    setStoredIsHighContrastMode(isHighContrast)
  }

  const guessesRef = useRef(guesses)
  guessesRef.current = guesses
  const categoriesRef = useRef(categories)
  categoriesRef.current = categories
  const lengthRef = useRef(lengthRange)
  lengthRef.current = lengthRange
  const classicRef = useRef(classicMode)
  classicRef.current = classicMode
  const middlingRerollRef = useRef<() => void>(() => {})
  const hexiconRerollRef = useRef<() => void>(() => {})
  const statsRef = useRef(allStats)
  statsRef.current = allStats
  const historyRef = useRef(history)
  historyRef.current = history
  const profileRef = useRef(profileName)
  profileRef.current = profileName

  const commitStats = useCallback((next: AllStats) => {
    statsRef.current = next
    setAllStats(next)
    saveAllStats(next)
  }, [])

  const commitHistory = useCallback((next: History) => {
    historyRef.current = next
    setHistory(next)
    saveHistory(next)
  }, [])

  // Ask the server which mode it runs in (device-only when there is none).
  useEffect(() => {
    let cancelled = false
    getApi()
      .getConfig()
      .then((c) => !cancelled && setHistoryMode(c.historyMode))
      .catch(() => !cancelled && setHistoryMode('device'))
    return () => {
      cancelled = true
    }
  }, [])

  // Send local counts to the server and take back the merged result.
  // `replace` drops the local counts first (used when switching to another
  // person's name, so one person's history never leaks into another's).
  const syncProfile = useCallback(
    async (name: string, replace = false) => {
      const base = replace ? {} : historyRef.current.counts
      const result = await getApi().syncHistory(
        name,
        base,
        replace ? undefined : statsRef.current
      )
      const merged = mergeHistories(
        replace ? { counts: {} } : historyRef.current,
        { counts: result.counts }
      )
      commitHistory(merged)
      const remote: AllStats = {
        animals: cleanStats(result.stats?.animals, 'animals'),
        classic: cleanStats(result.stats?.classic, 'classic'),
        middling: cleanStats(result.stats?.middling, 'middling'),
        hexicon: cleanStats(result.stats?.hexicon, 'hexicon'),
      }
      commitStats(replace ? remote : mergeAllStats(statsRef.current, remote))
      setProfileName(result.name)
      saveProfileName(result.name)
      return merged
    },
    [commitHistory, commitStats]
  )

  // On load, in profile mode with a name: pull the server's history. A round
  // nobody has started yet is re-drawn so it already reflects that history.
  useEffect(() => {
    if (historyMode !== 'profile' || !profileRef.current) return
    syncProfile(profileRef.current)
      .then((merged) => {
        middlingRerollRef.current()
        hexiconRerollRef.current()
        if (guessesRef.current.length === 0) {
          setClassicGame(classicRef.current)
          setSolution((prev) =>
            pickNewSolution({
              categories: categoriesRef.current,
              lengths: lengthRef.current,
              classic: classicRef.current,
              history: merged,
              previous: prev,
            })
          )
        }
      })
      .catch(() => {
        // offline or server down: keep playing on local history
      })
  }, [historyMode, syncProfile])

  // First run in profile mode: ask for a name once the how-to has been seen.
  const [hasSeenInfo, setHasSeenInfo] = useState(!initialGame.isNew)
  useEffect(() => {
    if (isInfoModalOpen) setHasSeenInfo(true)
  }, [isInfoModalOpen])
  useEffect(() => {
    if (
      historyMode === 'profile' &&
      !profileName &&
      !profileSkipped &&
      hasSeenInfo &&
      !isInfoModalOpen
    ) {
      setIsProfileModalOpen(true)
    }
  }, [historyMode, profileName, profileSkipped, hasSeenInfo, isInfoModalOpen])

  const handleSaveProfile = async (name: string) => {
    const previous = profileRef.current
    const switching = !!previous && !sameProfile(previous, name)
    try {
      await syncProfile(name, switching)
    } catch (e) {
      return "Couldn't reach the server. Check your connection and try again."
    }
    setProfileSkipped(false)
    saveProfileSkipped(false)
    setIsProfileModalOpen(false)
  }

  const handleSignOut = () => {
    setProfileName('')
    saveProfileName('')
    setProfileSkipped(true)
    saveProfileSkipped(true)
    setIsProfileModalOpen(false)
  }

  const handleSkipProfile = () => {
    setProfileSkipped(true)
    saveProfileSkipped(true)
    setIsProfileModalOpen(false)
  }

  // A round ended: count it in this mode's stats and the word history, then
  // push both to the server when a profile is in use.
  const finishRound = (
    mode: 'animals' | 'classic' | 'middling' | 'hexicon',
    count: number,
    wordKey: string
  ) => {
    commitStats({
      ...statsRef.current,
      [mode]: addStatsForCompletedGame(statsRef.current[mode], count, mode),
    })
    commitHistory(recordCompletion(historyRef.current, wordKey))
    if (historyMode === 'profile' && profileRef.current) {
      syncProfile(profileRef.current).catch(() => {
        // it will be merged in on the next successful sync
      })
    }
  }

  const completeGame = (count: number) =>
    finishRound(classicGame ? 'classic' : 'animals', count, solution)

  const getHistory = useCallback(() => historyRef.current, [])
  const middling = useMiddling({
    getHistory,
    onComplete: (r: MiddlingResult) =>
      finishRound('middling', r.wrongGuesses, historyKey(r.answer)),
  })
  middlingRerollRef.current = middling.reroll

  const hexicon = useHexicon({
    getHistory,
    onComplete: (r: HexiconResult) =>
      finishRound('hexicon', r.rank, hexiconHistoryKey(r.pangram)),
  })
  hexiconRerollRef.current = hexicon.reroll

  const setGame = (next: Game) => {
    setGameState(next)
    saveGame(next)
    hideAllAlerts()
  }

  const onMiddlingEnter = () => {
    const problem = middling.enter()
    if (!problem) return
    showErrorAlert(
      {
        letters: 'Letters only',
        short: 'Use at least 3 letters',
        long: 'Too long (15 letters max)',
        unknown: 'Not in word list',
        repeat: 'Already guessed',
      }[problem]
    )
  }

  const onHexiconEnter = () => {
    const result = hexicon.enter()
    if (!result) return
    if ('problem' in result) {
      showErrorAlert(
        {
          short: 'Too short',
          letters: 'Bad letters',
          center: 'Missing center letter',
          unknown: 'Not in word list',
          repeat: 'Already found',
        }[result.problem]
      )
    } else {
      const praise = result.pangram
        ? 'Pangram!'
        : result.points >= 7
        ? 'Awesome!'
        : result.points === 6
        ? 'Great!'
        : result.points === 5
        ? 'Nice!'
        : 'Good'
      showSuccessAlert(`${praise} +${result.points}`, { durationMs: 1200 })
    }
  }

  // first time in Middling or Hexicon: show how it works
  useEffect(() => {
    if (game === 'wordimals') return
    const seenKey = `${game}InfoSeen`
    try {
      if (localStorage.getItem(seenKey)) return
      localStorage.setItem(seenKey, '1')
    } catch (e) {
      // show it again next time
    }
    setIsInfoModalOpen(true)
  }, [game])

  // Settings take effect on the next round. Before the first guess there is
  // nothing to lose, so the round on screen is redrawn straight away.
  const applySettings = (
    next: Partial<{
      categories: Category[]
      lengths: LengthRange
      classic: boolean
    }>
  ) => {
    if (guessesRef.current.length > 0) return
    const classic = next.classic ?? classicRef.current
    setClassicGame(classic)
    setSolution((prev) =>
      pickNewSolution({
        categories: next.categories ?? categoriesRef.current,
        lengths: next.lengths ?? lengthRef.current,
        classic,
        history: historyRef.current,
        previous: prev,
      })
    )
  }

  const handleCategory = (category: Category, enabled: boolean) => {
    const next = CATEGORIES.map((c) => c.id).filter((id) =>
      id === category ? enabled : categories.includes(id)
    )
    setCategories(next)
    saveCategories(next)
    applySettings({ categories: next })
  }

  const handleLengthRange = (range: LengthRange) => {
    setLengthRange(range)
    saveLengthRange(range)
    applySettings({ lengths: range })
  }

  const handleClassicMode = (classic: boolean) => {
    setClassicMode(classic)
    saveClassicMode(classic)
    applySettings({ classic })
  }

  const clearCurrentRowClass = () => {
    setCurrentRowClass('')
  }

  useEffect(() => {
    saveGameStateToLocalStorage({ guesses, solution, classic: classicGame })
  }, [guesses, solution, classicGame])

  useEffect(() => {
    if (isGameWon) {
      const winMessage =
        WIN_MESSAGES[Math.floor(Math.random() * WIN_MESSAGES.length)]
      const delayMs = REVEAL_TIME_MS * solution.length

      showSuccessAlert(winMessage, {
        delayMs,
        onClose: () => setIsStatsModalOpen(true),
      })
    }

    if (isGameLost) {
      showErrorAlert(CORRECT_WORD_MESSAGE(solution), {
        persist: true,
        delayMs: REVEAL_TIME_MS * solution.length + 1,
      })
      const timer = setTimeout(
        () => {
          setIsStatsModalOpen(true)
        },
        (solution.length + 1) * REVEAL_TIME_MS
      )
      return () => clearTimeout(timer)
    }
  }, [isGameWon, isGameLost, solution, showSuccessAlert, showErrorAlert])

  const solutionCategory = categoryOf(solution)
  const hint = CATEGORIES.find((c) => c.id === solutionCategory)?.hint
  const showHint =
    !classicGame &&
    !!hint &&
    (categories.length > 1 || solutionCategory !== 'animals')

  const startNewGame = () => {
    hideAllAlerts()
    setIsStatsModalOpen(false)
    setCurrentGuess('')
    setCurrentRowClass('')
    setIsRevealing(false)
    setGuesses([])
    setClassicGame(classicMode)
    setSolution(
      pickNewSolution({
        categories,
        lengths: lengthRange,
        classic: classicMode,
        history: historyRef.current,
        previous: solution,
      })
    )
  }

  const onChar = (value: string) => {
    if (
      unicodeLength(`${currentGuess}${value}`) <= solution.length &&
      guesses.length < MAX_CHALLENGES &&
      !isGameWon
    ) {
      setCurrentGuess(`${currentGuess}${value}`)
    }
  }

  const onDelete = () => {
    setCurrentGuess(
      new GraphemeSplitter().splitGraphemes(currentGuess).slice(0, -1).join('')
    )
  }

  const onEnter = () => {
    if (isGameOver) {
      return
    }

    if (!(unicodeLength(currentGuess) === solution.length)) {
      setCurrentRowClass('jiggle')
      return showErrorAlert(NOT_ENOUGH_LETTERS_MESSAGE, {
        onClose: clearCurrentRowClass,
      })
    }

    if (!isWordInWordList(currentGuess, classicGame)) {
      setCurrentRowClass('jiggle')
      return showErrorAlert(WORD_NOT_FOUND_MESSAGE, {
        onClose: clearCurrentRowClass,
      })
    }

    // enforce hard mode - all guesses must contain all previously revealed letters
    if (isHardMode) {
      const firstMissingReveal = findFirstUnusedReveal(
        currentGuess,
        guesses,
        solution
      )
      if (firstMissingReveal) {
        setCurrentRowClass('jiggle')
        return showErrorAlert(firstMissingReveal, {
          onClose: clearCurrentRowClass,
        })
      }
    }

    setIsRevealing(true)
    // turn this back off after all
    // chars have been revealed
    setTimeout(() => {
      setIsRevealing(false)
    }, REVEAL_TIME_MS * solution.length)

    const winningWord = isWinningWord(currentGuess, solution)

    setGuesses([...guesses, currentGuess])
    setCurrentGuess('')

    if (winningWord) {
      completeGame(guesses.length)
      return
    }

    if (guesses.length === MAX_CHALLENGES - 1) {
      completeGame(guesses.length + 1)
    }
  }

  return (
    <div className="app-height">
      <div className="flex h-full flex-col">
        <Navbar
          game={game}
          setGame={setGame}
          setIsInfoModalOpen={setIsInfoModalOpen}
          setIsStatsModalOpen={setIsStatsModalOpen}
          setIsSettingsModalOpen={setIsSettingsModalOpen}
        />

        <div className="mx-auto flex min-h-0 w-full grow flex-col px-1 pt-2 pb-8 sm:px-6 md:max-w-7xl lg:px-8 short:pb-2 short:pt-2">
          {game === 'hexicon' ? (
            <div className="flex min-h-0 grow flex-col justify-start overflow-y-auto pb-6 short:pb-2">
              <HexiconBoard
                puzzle={hexicon.puzzle}
                found={hexicon.found}
                common={hexicon.common}
                typed={hexicon.typed}
                score={hexicon.score}
                total={hexicon.total}
                rank={hexicon.rank}
                over={hexicon.over}
                onLetter={hexicon.type}
                onDelete={hexicon.backspace}
                onEnter={onHexiconEnter}
                onShuffle={hexicon.shuffle}
                onReveal={hexicon.reveal}
                onPlayAgain={hexicon.newGame}
              />
            </div>
          ) : game === 'middling' ? (
            <>
              <div className="flex grow flex-col justify-center pb-6 short:pb-2">
                <MiddlingBoard
                  puzzle={middling.puzzle}
                  guesses={middling.guesses}
                  typed={middling.typed}
                  isWon={middling.isWon}
                  isLost={middling.isLost}
                  onPlayAgain={middling.newGame}
                />
              </div>
              <Keyboard
                onChar={middling.type}
                onDelete={middling.backspace}
                onEnter={onMiddlingEnter}
                solution=""
                guesses={[]}
                isRevealing={false}
              />
            </>
          ) : (
            <>
              <div className="flex grow flex-col justify-center pb-6 short:pb-2">
                {showHint && (
                  <p className="mb-2 text-center text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
                    {hint}
                  </p>
                )}
                <Grid
                  solution={solution}
                  guesses={guesses}
                  currentGuess={currentGuess}
                  isRevealing={isRevealing}
                  currentRowClassName={currentRowClass}
                />
                {isGameOver && !isRevealing && (
                  <PlayAgainButton onClick={startNewGame} className="mt-4" />
                )}
              </div>
              <Keyboard
                onChar={onChar}
                onDelete={onDelete}
                onEnter={onEnter}
                solution={solution}
                guesses={guesses}
                isRevealing={isRevealing}
              />
            </>
          )}
          <InfoModal
            game={game}
            isOpen={isInfoModalOpen}
            handleClose={() => setIsInfoModalOpen(false)}
          />
          <StatsModal
            isOpen={isStatsModalOpen}
            handleClose={() => setIsStatsModalOpen(false)}
            solution={solution}
            guesses={
              game === 'middling'
                ? middling.guesses
                : game === 'hexicon'
                ? []
                : guesses
            }
            gameStats={stats}
            isGameLost={
              game === 'middling'
                ? middling.isLost
                : game === 'hexicon'
                ? hexicon.over && hexicon.rank < GENIUS_INDEX
                : isGameLost
            }
            isGameWon={
              game === 'middling'
                ? middling.isWon
                : game === 'hexicon'
                ? hexicon.over && hexicon.rank >= GENIUS_INDEX
                : isGameWon
            }
            hideShare={game !== 'wordimals'}
            handleShareToClipboard={() => showSuccessAlert(GAME_COPIED_MESSAGE)}
            handleShareFailure={() =>
              showErrorAlert(SHARE_FAILURE_TEXT, {
                durationMs: LONG_ALERT_TIME_MS,
              })
            }
            modeLabel={
              game === 'middling'
                ? 'Middling'
                : game === 'hexicon'
                ? 'Hexicon (a win is Genius or better)'
                : classicGame
                ? 'Classic Wordle'
                : undefined
            }
            handlePlayAgain={() => {
              setIsStatsModalOpen(false)
              if (game === 'middling') middling.newGame()
              else if (game === 'hexicon') hexicon.newGame()
              else startNewGame()
            }}
            isHardMode={isHardMode}
            isDarkMode={isDarkMode}
            isHighContrastMode={isHighContrastMode}
            numberOfGuessesMade={
              game === 'middling'
                ? middling.guesses.length
                : game === 'hexicon'
                ? hexicon.rank + 1
                : guesses.length
            }
            rowLabels={
              game === 'hexicon' ? RANKS.map((r) => r.name) : undefined
            }
          />
          <SettingsModal
            game={game}
            handleGame={setGame}
            isOpen={isSettingsModalOpen}
            handleClose={() => setIsSettingsModalOpen(false)}
            isHardMode={isHardMode}
            handleHardMode={handleHardMode}
            themeMode={themeMode}
            handleThemeMode={handleThemeMode}
            isHighContrastMode={isHighContrastMode}
            handleHighContrastMode={handleHighContrastMode}
            categories={categories}
            handleCategory={handleCategory}
            lengthRange={lengthRange}
            handleLengthRange={handleLengthRange}
            classicMode={classicMode}
            handleClassicMode={handleClassicMode}
            profileName={historyMode === 'profile' ? profileName : null}
            handleOpenProfile={() => {
              setIsSettingsModalOpen(false)
              setIsProfileModalOpen(true)
            }}
            handleNewGame={() => {
              setIsSettingsModalOpen(false)
              if (game === 'middling') middling.newGame()
              else if (game === 'hexicon') hexicon.newGame()
              else startNewGame()
            }}
          />
          <ProfileModal
            isOpen={isProfileModalOpen}
            handleClose={() => {
              setIsProfileModalOpen(false)
              if (!profileName) {
                setProfileSkipped(true)
                saveProfileSkipped(true)
              }
            }}
            currentName={profileName}
            handleSave={handleSaveProfile}
            handleSignOut={handleSignOut}
            handleSkip={handleSkipProfile}
          />
          <AlertContainer />
        </div>
      </div>
    </div>
  )
}

export default App
