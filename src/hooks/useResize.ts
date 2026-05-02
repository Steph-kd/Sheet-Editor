import { useCallback, useEffect, useRef } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useHistoryStore } from '@/stores/useHistoryStore'
import { ResizeCommand } from '@/commands'

export function useResize() {
  const dragging = useRef<{
    type: 'row' | 'column'
    id: string
    startPos: number
    startSize: number
  } | null>(null)

  const onMouseDown = useCallback((type: 'row' | 'column', id: string, e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    const sheet = useTableStore.getState().getActiveSheet()
    if (!sheet) return
    const startSize = type === 'row' ? sheet.rowHeights[id] : sheet.columnWidths[id]
    const clientPos = type === 'row'
      ? ('touches' in e ? e.touches[0].clientY : e.clientY)
      : ('touches' in e ? e.touches[0].clientX : e.clientX)

    dragging.current = { type, id, startPos: clientPos, startSize }
  }, [])

  useEffect(() => {
    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (!dragging.current) return
      const { type, id, startPos, startSize } = dragging.current
      const clientPos = type === 'row'
        ? ('touches' in e ? e.touches[0].clientY : e.clientY)
        : ('touches' in e ? e.touches[0].clientX : e.clientX)
      const diff = clientPos - startPos
      const newSize = Math.max(type === 'row' ? 24 : 40, startSize + diff)
      if (type === 'row') {
        useTableStore.getState().updateRowHeight(id, newSize)
      } else {
        useTableStore.getState().updateColumnWidth(id, newSize)
      }
    }

    const handleUp = () => {
      if (!dragging.current) return
      const { type, id, startSize } = dragging.current
      const sheet = useTableStore.getState().getActiveSheet()
      if (sheet) {
        const currentSize = type === 'row' ? sheet.rowHeights[id] : sheet.columnWidths[id]
        if (currentSize !== startSize) {
          const cmd = new ResizeCommand(type, id, startSize, currentSize)
          useHistoryStore.getState().pushCommand(cmd)
        }
      }
      dragging.current = null
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    window.addEventListener('touchmove', handleMove)
    window.addEventListener('touchend', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
      window.removeEventListener('touchmove', handleMove)
      window.removeEventListener('touchend', handleUp)
    }
  }, [])

  return { onMouseDown }
}
