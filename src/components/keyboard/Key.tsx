import classnames from 'classnames'
import { ReactNode } from 'react'

import { REVEAL_TIME_MS } from '../../constants/settings'
import { getStoredIsHighContrastMode } from '../../lib/localStorage'
import { CharStatus } from '../../lib/statuses'

type Props = {
  children?: ReactNode
  value: string
  width?: number
  status?: CharStatus
  onClick: (value: string) => void
  isRevealing?: boolean
  // length of the current answer; keys recolor after its tiles have flipped
  wordLength?: number
}

export const Key = ({
  children,
  status,
  width = 40,
  value,
  onClick,
  isRevealing,
  wordLength = 5,
}: Props) => {
  const keyDelayMs = REVEAL_TIME_MS * wordLength
  const isHighContrast = getStoredIsHighContrastMode()

  const classes = classnames(
    'key xxshort:h-8 xxshort:w-8 xxshort:text-xxs xshort:w-10 xshort:h-10 flex short:h-12 h-14 items-center justify-center rounded mx-0.5 text-xs font-bold cursor-pointer select-none',
    {
      'transition ease-in-out': isRevealing,
      // unplayed keys stand out; eliminated ones fade into the background
      'bg-slate-300 text-slate-900 key-unused active:bg-slate-500 dark:bg-slate-500 dark:text-white dark:active:bg-slate-300':
        !status,
      'bg-slate-100 text-slate-300 dark:bg-slate-800 dark:text-slate-600':
        status === 'absent',
      'key-correct bg-orange-500 active:bg-orange-700 text-white':
        status === 'correct' && isHighContrast,
      'key-present bg-cyan-500 active:bg-cyan-700 text-white':
        status === 'present' && isHighContrast,
      'key-correct bg-green-500 active:bg-green-700 text-white':
        status === 'correct' && !isHighContrast,
      'key-present bg-yellow-500 active:bg-yellow-700 text-white':
        status === 'present' && !isHighContrast,
    }
  )

  const styles = {
    transitionDelay: isRevealing ? `${keyDelayMs}ms` : 'unset',
    width: `${width}px`,
  }

  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    onClick(value)
    event.currentTarget.blur()
  }

  return (
    <button
      style={styles}
      aria-label={`${value}${status ? ' ' + status : ''}`}
      className={classes}
      onClick={handleClick}
    >
      {children || value}
    </button>
  )
}
