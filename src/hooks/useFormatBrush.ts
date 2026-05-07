import { useState, useCallback, useEffect } from 'react'
import { CharFormats } from '@/types/table'

const formatBrushState = {
  isActive: false,
  copiedFormats: null as CharFormats | null,
  isPersistent: false,
}

function syncBodyClass() {
  if (formatBrushState.isActive) {
    document.body.classList.add('format-brush-active')
  } else {
    document.body.classList.remove('format-brush-active')
  }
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
    syncBodyClass()
  }
  return result
}

export function tryApplyLabelFormat(
  element: HTMLElement,
  onApplyRowLabel: (rowId: string, formats: CharFormats) => void,
  onApplyColLabel: (colId: string, formats: CharFormats) => void,
): boolean {
  if (!formatBrushState.isActive || !formatBrushState.copiedFormats) return false
  const wasPersistent = formatBrushState.isPersistent

  const rowHeader = element.closest('[data-row-header]') as HTMLElement
  if (rowHeader) {
    const rowId = rowHeader.getAttribute('data-row-id')
    if (rowId) {
      onApplyRowLabel(rowId, { ...formatBrushState.copiedFormats })
      if (!wasPersistent) {
        formatBrushState.isActive = false
        formatBrushState.copiedFormats = null
        syncBodyClass()
        window.dispatchEvent(new CustomEvent('formatbrush-consumed'))
      }
      return true
    }
  }

  const colHeader = element.closest('[data-col-header]') as HTMLElement
  if (colHeader) {
    const colId = colHeader.getAttribute('data-col-id')
    if (colId) {
      onApplyColLabel(colId, { ...formatBrushState.copiedFormats })
      if (!wasPersistent) {
        formatBrushState.isActive = false
        formatBrushState.copiedFormats = null
        syncBodyClass()
        window.dispatchEvent(new CustomEvent('formatbrush-consumed'))
      }
      return true
    }
  }

  return false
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
    syncBodyClass()
  }, [])

  const applyFormat = useCallback((): CharFormats | null => {
    if (!copiedFormats) return null
    const result = { ...copiedFormats }
    if (!isPersistent) {
      setIsActive(false)
      setCopiedFormats(null)
      formatBrushState.isActive = false
      formatBrushState.copiedFormats = null
      syncBodyClass()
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
    syncBodyClass()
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
