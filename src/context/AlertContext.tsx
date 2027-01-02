import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react'

import { ALERT_TIME_MS } from '../constants/settings'

type AlertStatus = 'success' | 'error' | undefined

type ShowOptions = {
  persist?: boolean
  delayMs?: number
  durationMs?: number
  onClose?: () => void
}

type AlertContextValue = {
  status: AlertStatus
  message: string | null
  isVisible: boolean
  showSuccess: (message: string, options?: ShowOptions) => void
  showError: (message: string, options?: ShowOptions) => void
  // Hide the current alert and cancel any that are still waiting to appear.
  hideAll: () => void
}

export const AlertContext = createContext<AlertContextValue | null>({
  status: 'success',
  message: null,
  isVisible: false,
  showSuccess: () => null,
  showError: () => null,
  hideAll: () => null,
})
AlertContext.displayName = 'AlertContext'

export const useAlert = () => useContext(AlertContext) as AlertContextValue

type Props = {
  children?: ReactNode
}

export const AlertProvider = ({ children }: Props) => {
  const [status, setStatus] = useState<AlertStatus>('success')
  const [message, setMessage] = useState<string | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  // Bumped by hideAll; alerts scheduled earlier see the change and drop out.
  const epoch = useRef(0)
  // The alert on screen, so that an older one's timer can't hide a newer one.
  const current = useRef(0)

  const show = useCallback(
    (showStatus: AlertStatus, newMessage: string, options?: ShowOptions) => {
      const {
        delayMs = 0,
        persist,
        onClose,
        durationMs = ALERT_TIME_MS,
      } = options || {}
      const scheduledEpoch = epoch.current

      setTimeout(() => {
        if (scheduledEpoch !== epoch.current) {
          return
        }
        setStatus(showStatus)
        setMessage(newMessage)
        setIsVisible(true)
        const id = ++current.current

        if (!persist) {
          setTimeout(() => {
            if (scheduledEpoch !== epoch.current) {
              return
            }
            if (id === current.current) setIsVisible(false)
            if (onClose) {
              onClose()
            }
          }, durationMs)
        }
      }, delayMs)
    },
    [setStatus, setMessage, setIsVisible]
  )

  const showError = useCallback(
    (newMessage: string, options?: ShowOptions) => {
      show('error', newMessage, options)
    },
    [show]
  )

  const showSuccess = useCallback(
    (newMessage: string, options?: ShowOptions) => {
      show('success', newMessage, options)
    },
    [show]
  )

  const hideAll = useCallback(() => {
    epoch.current += 1
    setIsVisible(false)
  }, [setIsVisible])

  return (
    <AlertContext.Provider
      value={{
        status,
        message,
        isVisible,
        showError,
        showSuccess,
        hideAll,
      }}
    >
      {children}
    </AlertContext.Provider>
  )
}
