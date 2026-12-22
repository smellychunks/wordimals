import { RefreshIcon } from '@heroicons/react/outline'
import classnames from 'classnames'

import { PLAY_AGAIN_TEXT } from '../constants/strings'

type Props = {
  onClick: () => void
  className?: string
}

export const PlayAgainButton = ({ onClick, className }: Props) => {
  return (
    <button
      type="button"
      data-testid="play-again"
      className={classnames(
        'mx-auto inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-6 py-2 text-center text-base font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2',
        className
      )}
      onClick={onClick}
    >
      <RefreshIcon className="mr-2 h-5 w-5" />
      {PLAY_AGAIN_TEXT}
    </button>
  )
}
