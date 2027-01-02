import { act, render, screen } from '@testing-library/react'

import { AlertContainer } from '../components/alerts/AlertContainer'
import { AlertProvider, useAlert } from './AlertContext'

test("an older alert's timer does not hide a newer alert", () => {
  jest.useFakeTimers()
  ;(window as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  let alerts: ReturnType<typeof useAlert>
  const Grab = () => {
    alerts = useAlert()
    return null
  }
  render(
    <AlertProvider>
      <Grab />
      <AlertContainer />
    </AlertProvider>
  )
  const onClose = jest.fn()
  act(() => alerts.showError('first', { onClose }))
  act(() => void jest.advanceTimersByTime(1500))
  act(() => alerts.showError('second'))
  act(() => void jest.advanceTimersByTime(1000)) // the first one's time is up
  expect(onClose).toHaveBeenCalled()
  expect(alerts!.isVisible).toBe(true)
  expect(screen.getByText('second')).toBeInTheDocument()
  act(() => void jest.advanceTimersByTime(1500))
  expect(alerts!.isVisible).toBe(false)
  jest.useRealTimers()
})
