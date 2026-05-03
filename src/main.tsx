import React, { useEffect, useRef } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/globals.css'
import { initDatabase } from './services/db'
import { useAuthSubscription } from './stores/useAuthStore'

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

initDatabase().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthInitializer>
          <App />
        </AuthInitializer>
      </BrowserRouter>
    </React.StrictMode>,
  )
})
