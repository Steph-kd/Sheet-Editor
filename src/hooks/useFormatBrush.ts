import { useState, useCallback, useEffect } from 'react'
import { CharFormats } from '@/types/table'

const formatBrushState = {
  isActive: false,
  copiedFormats: null as CharFormats | null,
  isPersistent: false,
}

export function getFormatBrushState() {
  return formatBrushState
}

export function consumeFormatBrush(): CharFormats | null {
  if (!formatBrushState.isActive || !formatBrushState.copiedFormats) return null
  const result = { ...formatBrushState.copiedFormats }
  if (!formatBrushState.isPersistent) {
    formatBrushState.isActive = false
    formatBrushState.copiedFormats = null
  }
  return result
}

export function useFormatBrush() {
  const [isActive, setIsActive] = useState(false)
  const [isPersistent, setIsPersistent] = useState(false)
  const [copiedFormats, setCopiedFormats] = useState<CharFormats | null>(null)

  const copyFormat = useCallback((formats: CharFormats) => {
    setCopiedFormats({ ...formats })
    setIsActive(true)
    setIsPersistent(false)
    formatBrushState.isActive = true
    formatBrushState.copiedFormats = { ...formats }
    formatBrushState.isPersistent = false
  }, [])

  const applyFormat = useCallback((): CharFormats | null => {
    if (!copiedFormats) return null
    const result = { ...copiedFormats }
    if (!isPersistent) {
      setIsActive(false)
      setCopiedFormats(null)
      formatBrushState.isActive = false
      formatBrushState.copiedFormats = null
    }
    return result
  }, [copiedFormats, isPersistent])

  const reset = useCallback(() => {
    setIsActive(false)
    setIsPersistent(false)
    setCopiedFormats(null)
    formatBrushState.isActive = false
    formatBrushState.isPersistent = false
    formatBrushState.copiedFormats = null
  }, [])

  const togglePersistent = useCallback(() => {
    setIsPersistent(prev => !prev)
    formatBrushState.isPersistent = !formatBrushState.isPersistent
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
