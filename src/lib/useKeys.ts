import { useEffect, useLayoutEffect, useRef } from 'react'

type Handlers = {
  onLetter: (letter: string) => void
  onDelete: () => void
  onEnter: () => void
}

// A physical keyboard. One listener stays in place and always calls the newest
// handlers, so letters typed in quick succession are never lost.
export const useKeys = (handlers: Handlers) => {
  const latest = useRef(handlers)
  useLayoutEffect(() => {
    latest.current = handlers
  })

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // typing in a text box (the name field) is not guessing
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.code === 'Enter') latest.current.onEnter()
      else if (e.code === 'Backspace') latest.current.onDelete()
      else if (/^[a-zA-Z]$/.test(e.key)) latest.current.onLetter(e.key)
    }
    window.addEventListener('keyup', listener)
    return () => window.removeEventListener('keyup', listener)
  }, [])
}
