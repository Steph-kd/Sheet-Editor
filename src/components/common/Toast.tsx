import React from 'react'
import { useUIStore } from '@/stores/useUIStore'

export const Toast: React.FC = () => {
  const message = useUIStore(s => s.toastMessage)
  const toastType = useUIStore(s => s.toastType)

  if (!message) return null

  if (toastType === 'autosave') {
    return (
      <div className="fixed top-4 right-4 z-50 animate-fade-in">
        <div className="bg-white shadow-card rounded-btn-sm px-4 py-2 text-sm text-body border border-divider">
          {message}
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none animate-fade-in">
      <div className="bg-white shadow-card rounded-btn-sm px-4 py-2 text-sm text-body border border-divider">
        {message}
      </div>
    </div>
  )
}
