import { useEffect } from 'react'
import { useHistoryStore } from '@/stores/useHistoryStore'
import { useUIStore } from '@/stores/useUIStore'

export function useKeyboard() {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isTextarea = target.tagName === 'TEXTAREA' || target.tagName === 'INPUT'
      const isMac = navigator.platform.toUpperCase().includes('MAC')
      const mod = isMac ? e.metaKey : e.ctrlKey

      if (mod && e.key === 'z' && !e.shiftKey) {
        if (isTextarea) return
        e.preventDefault()
        useHistoryStore.getState().undo()
      }

      if (mod && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        if (isTextarea) return
        e.preventDefault()
        useHistoryStore.getState().redo()
      }

      if (mod && e.key === 'b') {
        e.preventDefault()
        document.getElementById('format-bold')?.click()
      }
      if (mod && e.key === 'i') {
        e.preventDefault()
        document.getElementById('format-italic')?.click()
      }
      if (mod && e.key === 'u') {
        e.preventDefault()
        document.getElementById('format-underline')?.click()
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
}
