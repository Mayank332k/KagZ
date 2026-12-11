import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'

// Defer service worker registration until the app is idle so precaching never
// competes with critical route/auth requests on first load.
if (typeof window !== 'undefined') {
  const registerPwa = () => registerSW({ immediate: true })
  window.addEventListener(
    'load',
    () => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(registerPwa, { timeout: 3000 })
      } else {
        setTimeout(registerPwa, 2500)
      }
    },
    { once: true },
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
