import { useState, useCallback, useEffect } from 'react'
import { CharFormats } from '@/types/table'
import { useTableStore } from '@/stores/useTableStore'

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

function extractCharFormats(formats: CharFormats): CharFormats {
  return {
    bold: formats.bold,
    italic: formats.italic,
    underline: formats.underline,
    strikethrough: formats.strikethrough,
    fontFamily: formats.fontFamily,
    fontSize: formats.fontSize,
    color: formats.color,
  }
}

function applyFormatToHeader(type: 'row' | 'col', id: string): boolean {
  if (!formatBrushState.isActive || !formatBrushState.copiedFormats) return false
  const key = type === 'row' ? `row-${id}` : `col-${id}`
  const formats = extractCharFormats(formatBrushState.copiedFormats)
  useTableStore.getState().updateHeaderStyle(key, formats)
  if (!formatBrushState.isPersistent) {
    formatBrushState.isActive = false
    formatBrushState.copiedFormats = null
  }
  window.dispatchEvent(new Event('formatbrush-consumed'))
  return true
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

  useEffect(() => {
    if (!isActive) {
      document.body.classList.remove('format-brush-active')
      return
    }
    document.body.classList.add('format-brush-active')
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      const rowHeader = target.closest('[data-row-header]') as HTMLElement | null
      const colHeader = target.closest('[data-col-header]') as HTMLElement | null
      if (rowHeader) {
        const rowId = rowHeader.getAttribute('data-row-header')
        if (rowId) {
          e.preventDefault()
          e.stopPropagation()
          applyFormatToHeader('row', rowId)
        }
      } else if (colHeader) {
        const colId = colHeader.getAttribute('data-col-header')
        if (colId) {
          e.preventDefault()
          e.stopPropagation()
          applyFormatToHeader('col', colId)
        }
      }
    }
    document.addEventListener('click', handleClick, true)
    return () => {
      document.removeEventListener('click', handleClick, true)
    }
  }, [isActive])

  useEffect(() => {
    const onConsumed = () => {
      if (!formatBrushState.isPersistent) {
        setIsActive(false)
        setCopiedFormats(null)
        setIsPersistent(false)
      }
    }
    window.addEventListener('formatbrush-consumed', onConsumed)
    return () => window.removeEventListener('formatbrush-consumed', onConsumed)
  }, [])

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
