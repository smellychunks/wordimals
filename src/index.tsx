import './index.css'

import React from 'react'
import ReactDOM from 'react-dom'

import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AlertProvider } from './context/AlertContext'
import reportWebVitals from './reportWebVitals'

ReactDOM.render(
  <React.StrictMode>
    <ErrorBoundary>
      <AlertProvider>
        <App />
      </AlertProvider>
    </ErrorBoundary>
  </React.StrictMode>,
  document.getElementById('root')
)

// Keep a copy of the app on the device so it opens when the server is slow or
// out of reach. Browsers only allow this over HTTPS (or on localhost).
if (
  process.env.NODE_ENV === 'production' &&
  'serviceWorker' in navigator &&
  !('__WORDIMALS_API__' in window)
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals()
