import { useState, useCallback, useEffect } from 'react'
import { CharFormats } from '@/types/table'

export function useFormatBrush() {
  const [isActive, setIsActive] = useState(false)
  const [isPersistent, setIsPersistent] = useState(false)
  const [copiedFormats, setCopiedFormats] = useState<CharFormats | null>(null)

  const copyFormat = useCallback((formats: CharFormats) => {
    setCopiedFormats({ ...formats })
    setIsActive(true)
    setIsPersistent(false)
  }, [])

  const applyFormat = useCallback((): CharFormats | null => {
    if (!copiedFormats) return null
    const result = { ...copiedFormats }
    if (!isPersistent) {
      setIsActive(false)
      setCopiedFormats(null)
    }
    return result
  }, [copiedFormats, isPersistent])

  const reset = useCallback(() => {
    setIsActive(false)
    setIsPersistent(false)
    setCopiedFormats(null)
  }, [])

  const togglePersistent = useCallback(() => {
    setIsPersistent(prev => !prev)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isActive) {
        reset()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, reset])

  return {
    isActive,
    isPersistent,
    copiedFormats,
    copyFormat,
    applyFormat,
    reset,
    togglePersistent,
  }
}
