import { useEffect, useState } from 'react'

import { MAX_NAME_LENGTH, isValidName } from '../../lib/profile'
import { BaseModal } from './BaseModal'

type Props = {
  isOpen: boolean
  handleClose: () => void
  currentName: string
  // resolves with an error message, or nothing on success
  handleSave: (name: string) => Promise<string | void>
  handleSignOut: () => void
  handleSkip: () => void
}

export const ProfileModal = ({
  isOpen,
  handleClose,
  currentName,
  handleSave,
  handleSignOut,
  handleSkip,
}: Props) => {
  const [value, setValue] = useState(currentName)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setValue(currentName)
      setError('')
    }
  }, [isOpen, currentName])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValidName(value)) {
      setError('Type a name (up to ' + MAX_NAME_LENGTH + ' characters).')
      return
    }
    setIsSaving(true)
    const problem = await handleSave(value)
    setIsSaving(false)
    if (problem) setError(problem)
  }

  return (
    <BaseModal title="Your name" isOpen={isOpen} handleClose={handleClose}>
      <form onSubmit={submit} className="mt-2 text-left">
        <p className="text-sm text-gray-500 dark:text-gray-300">
          Type your name to keep track of the words you've played, on any
          device. Spell it the same way each time; capitals and extra spaces
          don't matter. There's no password, so anyone who types your name
          shares your history.
        </p>
        <input
          type="text"
          autoFocus
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          maxLength={MAX_NAME_LENGTH * 2}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Enter name"
          aria-label="Your name"
          className="mt-4 block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-base text-gray-900 focus:border-green-500 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400"
        />
        {error && (
          <p
            role="alert"
            className="mt-2 text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={isSaving}
          className="mt-4 w-full rounded-md border border-transparent bg-green-600 px-4 py-2 text-center text-base font-medium text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-offset-gray-800"
        >
          {isSaving ? 'Saving…' : currentName ? 'Switch name' : 'Save name'}
        </button>
        <div className="mt-3 flex justify-between text-sm">
          {currentName ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="text-gray-500 underline dark:text-gray-300"
            >
              Use this device only
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSkip}
              className="text-gray-500 underline dark:text-gray-300"
            >
              Not now
            </button>
          )}
        </div>
      </form>
    </BaseModal>
  )
}
