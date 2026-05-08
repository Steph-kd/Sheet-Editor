import React, { useEffect, useRef } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/globals.css'
import './styles/print.css'
import { initDatabase } from './services/db'
import { useAuthSubscription } from './stores/useAuthStore'
import { startAutoSync, stopAutoSync } from './services/syncEngine'
import { isSyncEnabled } from './utils/syncSwitch'

const AuthInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { initAuth, setup } = useAuthSubscription()
  const initialized = useRef(false)

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true
      initAuth()
      const subscription = setup()
      return () => {
        subscription?.unsubscribe()
      }
    }
  }, [initAuth, setup])

  return <>{children}</>
}

const SyncInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    if (!isSyncEnabled()) return
    startAutoSync()
    return () => {
      stopAutoSync()
    }
  }, [])

  return <>{children}</>
}

initDatabase().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthInitializer>
          <SyncInitializer>
            <App />
          </SyncInitializer>
        </AuthInitializer>
      </BrowserRouter>
    </React.StrictMode>,
  )
})
