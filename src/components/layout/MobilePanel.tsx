import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { FormatToolbar } from '@/components/format/FormatToolbar'
import { cellKey, createDefaultCellData, getCellText, segmentsToHtml, htmlToSegments, RichTextSegment, DEFAULT_CHAR_FORMATS } from '@/types/table'
import { EditCellCommand } from '@/commands'
import { X } from 'lucide-react'

export const MobilePanel: React.FC = () => {
  const selectedCell = useUIStore(s => s.selectedCell)
  const isMobile = useUIStore(s => s.isMobile)
  const setSelectedCell = useUIStore(s => s.setSelectedCell)
  const mobilePanelHeight = useUIStore(s => s.mobilePanelHeight)
  const setMobilePanelHeight = useUIStore(s => s.setMobilePanelHeight)
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const [isEditing, setIsEditing] = useState(false)
  const prevCellKeyRef = useRef('')
  const editorRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const startY = useRef(0)
  const startH = useRef(0)
  const savedRangeRef = useRef<Range | null>(null)

  useEffect(() => {
    const save = () => {
      const sel = window.getSelection()
      if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
        savedRangeRef.current = sel.getRangeAt(0).cloneRange()
      }
    }
    document.addEventListener('selectionchange', save)
    return () => document.removeEventListener('selectionchange', save)
  }, [editorRef])

  const restoreSelection = useCallback(() => {
    if (!editorRef.current) return
    editorRef.current.focus()
    if (savedRangeRef.current) {
      const sel = window.getSelection()
      if (sel) {
        sel.removeAllRanges()
        sel.addRange(savedRangeRef.current)
      }
    }
  }, [editorRef])

  useEffect(() => {
    if (selectedCell && sheet && editorRef.current) {
      const key = `${selectedCell.rowId}-${selectedCell.colId}`
      if (key !== prevCellKeyRef.current) {
        prevCellKeyRef.current = key
        const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
        editorRef.current.innerHTML = segmentsToHtml(data.segments)
      }
    }
  }, [selectedCell, sheet])

  useEffect(() => {
    if (selectedCell && sheet && !isEditing && editorRef.current) {
      const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
      const currentHtml = editorRef.current.innerHTML
      const newHtml = segmentsToHtml(data.segments)
      if (currentHtml !== newHtml) {
        editorRef.current.innerHTML = newHtml
      }
    }
  }, [sheet, selectedCell, isEditing])

  const handleInput = useCallback(() => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
    const oldSegments = data.segments.map(s => ({ ...s, formats: { ...s.formats } }))
    const newSegments = htmlToSegments(editorRef.current.innerHTML)
    executeCommand(new EditCellCommand(selectedCell.rowId, selectedCell.colId, oldSegments, newSegments))
  }, [selectedCell, sheet, executeCommand])

  const handleDragStart = (e: React.TouchEvent) => {
    dragging.current = true
    startY.current = e.touches[0].clientY
    startH.current = mobilePanelHeight
  }

  useEffect(() => {
    const handleMove = (e: TouchEvent) => {
      if (!dragging.current) return
      const diff = startY.current - e.touches[0].clientY
      const vh = window.innerHeight
      const newH = Math.max(30, Math.min(90, startH.current + (diff / vh) * 100))
      setMobilePanelHeight(newH)
    }
    const handleEnd = () => { dragging.current = false }
    window.addEventListener('touchmove', handleMove)
    window.addEventListener('touchend', handleEnd)
    return () => {
      window.removeEventListener('touchmove', handleMove)
      window.removeEventListener('touchend', handleEnd)
    }
  }, [mobilePanelHeight])

  if (!isMobile || !selectedCell) return null

  const rowIndex = sheet?.rowIds.indexOf(selectedCell.rowId) ?? -1
  const colIndex = sheet?.colIds.indexOf(selectedCell.colId) ?? -1

  return (
    <div
      className="fixed bottom-0 left-0 right-0 bg-white shadow-card rounded-t-btn-lg z-50 flex flex-col animate-slide-up"
      style={{ height: `${mobilePanelHeight}vh` }}
    >
      <div
        className="flex items-center justify-between px-4 py-2 border-b border-divider"
        onTouchStart={handleDragStart}
      >
        <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto absolute left-1/2 -translate-x-1/2 top-1.5" />
        <span className="text-xs text-aux mt-2">第{rowIndex + 1}行 第{colIndex + 1}列</span>
        <button
          onClick={() => setSelectedCell(null)}
          className="p-2 text-weak hover:text-body rounded transition-colors mt-1"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 p-3 overflow-auto min-h-0">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onFocus={() => setIsEditing(true)}
          onBlur={() => setIsEditing(false)}
          className="w-full border border-divider rounded-btn-sm p-2 text-sm text-body focus:outline-none focus:border-primary overflow-auto"
          style={{ minHeight: 80, maxHeight: 200, wordBreak: 'break-word', lineHeight: '1.6' }}
        />
        <div className="mt-2">
          <FormatToolbar editorRef={editorRef} restoreSelection={restoreSelection} />
        </div>
      </div>
    </div>
  )
}
