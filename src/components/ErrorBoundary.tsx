import { Component, ReactNode } from 'react'

// Rounds in progress; clearing them never touches stats, names or history.
const ROUND_KEYS = ['gameState', 'middlingState', 'hexiconState']

type Props = { children: ReactNode }
type State = { failed: boolean }

// Without this, any error while drawing leaves an empty (black) page.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  reset = () => {
    try {
      ROUND_KEYS.forEach((k) => localStorage.removeItem(k))
    } catch (e) {
      // storage unavailable
    }
    window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app-height flex flex-col items-center justify-center gap-4 px-6 text-center text-gray-900 dark:text-white">
        <p className="text-lg font-bold">Something went wrong</p>
        <button
          type="button"
          className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
        <button
          type="button"
          className="text-sm underline"
          onClick={this.reset}
        >
          Start new rounds (keeps your stats)
        </button>
      </div>
    )
  }
}
