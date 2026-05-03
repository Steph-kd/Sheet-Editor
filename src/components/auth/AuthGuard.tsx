import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/useAuthStore'

export const requireAuth = (Component: React.FC) => {
  const AuthenticatedComponent: React.FC = () => {
    const isAuthenticated = useAuthStore(s => s.isAuthenticated)
    if (!isAuthenticated) return <Navigate to="/login" replace />
    return <Component />
  }
  return AuthenticatedComponent
}
