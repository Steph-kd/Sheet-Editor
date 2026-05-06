import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { FormatToolbar, SidebarBgPicker } from '@/components/format/FormatToolbar'
import { cellKey, createDefaultCellData, getCellText, segmentsToHtml, htmlToSegments, RichTextSegment, DEFAULT_CHAR_FORMATS } from '@/types/table'
import { EditCellCommand } from '@/commands'
import { X } from 'lucide-react'

const MAX_IMAGE_SIZE = 20 * 1024 * 1024
const MAX_DOC_SIZE = 50 * 1024 * 1024

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function insertImageAtCursor(editor: HTMLDivElement, src: string) {
  editor.focus()
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return
  const range = sel.getRangeAt(0)
  range.deleteContents()
  const img = document.createElement('img')
  img.src = src
  img.setAttribute('data-cell-image', 'true')
  img.style.maxWidth = '100%'
  img.style.height = 'auto'
  range.insertNode(img)
  range.setStartAfter(img)
  range.collapse(true)
  sel.removeAllRanges()
  sel.addRange(range)
}

const SIDEBAR_BG_KEY = 'sidebar_bg_color'

function getStoredSidebarBg(): string {
  try {
    return localStorage.getItem(SIDEBAR_BG_KEY) || '#F8F9FA'
  } catch {
    return '#F8F9FA'
  }
}

export const Sidebar: React.FC = () => {
  const selectedCell = useUIStore(s => s.selectedCell)
  const sidebarVisible = useUIStore(s => s.sidebarVisible)
  const sidebarPosition = useUIStore(s => s.sidebarPosition)
  const sidebarWidth = useUIStore(s => s.sidebarWidth)
  const setSidebarWidth = useUIStore(s => s.setSidebarWidth)
  const isMobile = useUIStore(s => s.isMobile)
  const setSelectedCell = useUIStore(s => s.setSelectedCell)
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const [isEditing, setIsEditing] = useState(false)
  const [sidebarBg, setSidebarBg] = useState(getStoredSidebarBg)
  const prevCellKeyRef = useRef('')
  const editorRef = useRef<HTMLDivElement>(null)
  const widthDragRef = useRef<{ startX: number; startWidth: number } | null>(null)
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
    editorRef.current.focus({ preventScroll: true })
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
    } else {
      prevCellKeyRef.current = ''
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

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const sel = window.getSelection()
      if (!sel || !sel.rangeCount) return
      const range = sel.getRangeAt(0)
      range.deleteContents()
      const br = document.createElement('br')
      const textNode = document.createTextNode('\u200B')
      range.insertNode(textNode)
      range.insertNode(br)
      range.setStartAfter(textNode)
      range.collapse(true)
      sel.removeAllRanges()
      sel.addRange(range)
      handleInput()
    }
  }, [handleInput])

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const clipboardData = e.clipboardData
    if (!clipboardData) return

    const imageFiles: File[] = []
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i]
      if (file.type.startsWith('image/')) {
        imageFiles.push(file)
      }
    }

    if (imageFiles.length === 0) {
      for (let i = 0; i < clipboardData.items.length; i++) {
        const item = clipboardData.items[i]
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) imageFiles.push(file)
        }
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault()
      const editor = editorRef.current
      if (!editor) return

      const oversized = imageFiles.find(f => f.size > MAX_IMAGE_SIZE)
      if (oversized) {
        alert(`图片「${oversized.name}」超过 20MB 限制，请压缩后重试`)
        return
      }

      (async () => {
        for (const file of imageFiles) {
          const base64 = await readFileAsBase64(file)
          insertImageAtCursor(editor, base64)
        }
        handleInput()

        const docSize = new Blob([JSON.stringify(useTableStore.getState().getActiveSheet())]).size
        if (docSize > MAX_DOC_SIZE) {
          alert('文档数据已超过 50MB，建议移除部分图片以保证性能')
        }
      })()
    }
  }, [handleInput])

  const handleWidthDragStart = (e: React.MouseEvent) => {
    e.preventDefault()
    widthDragRef.current = { startX: e.clientX, startWidth: sidebarWidth }
    const handleMove = (ev: MouseEvent) => {
      if (!widthDragRef.current) return
      const diff = sidebarPosition === 'left' ? ev.clientX - widthDragRef.current.startX : widthDragRef.current.startX - ev.clientX
      const newWidth = Math.max(280, Math.min(600, widthDragRef.current.startWidth + diff))
      setSidebarWidth(newWidth)
    }
    const handleUp = () => {
      widthDragRef.current = null
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
  }

  const handleSidebarBgChange = useCallback((color: string) => {
    setSidebarBg(color)
    try {
      localStorage.setItem(SIDEBAR_BG_KEY, color)
    } catch {}
  }, [])

  if (isMobile || !sidebarVisible || !selectedCell) return null

  const rowIndex = sheet?.rowIds.indexOf(selectedCell.rowId) ?? -1
  const colIndex = sheet?.colIds.indexOf(selectedCell.colId) ?? -1

  return (
    <div
      className="h-full shadow-card z-40 flex flex-col shrink-0 relative"
      style={{
        width: sidebarWidth,
        minWidth: 280,
        maxWidth: 600,
        backgroundColor: sidebarBg,
        transition: 'width 0s',
        borderLeft: sidebarPosition === 'right' ? '1px solid #E5E7EB' : undefined,
        borderRight: sidebarPosition === 'left' ? '1px solid #E5E7EB' : undefined,
      }}
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-divider bg-white/60 shrink-0">
        <span className="text-xs text-aux font-medium">第{rowIndex + 1}行 第{colIndex + 1}列</span>
        <div className="flex items-center gap-1">
          <SidebarBgPicker currentBg={sidebarBg} onChange={handleSidebarBgChange} />
          <button
            onClick={() => setSelectedCell(null)}
            className="p-1 text-weak hover:text-body rounded transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 px-4 py-3 overflow-auto min-h-0">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => setIsEditing(true)}
          onBlur={() => setIsEditing(false)}
          className="w-full border-2 border-primary/30 rounded-btn-sm p-3 text-sm text-body focus:outline-none focus:border-primary overflow-auto bg-white shadow-sm"
          style={{ minHeight: 120, maxHeight: 400, wordBreak: 'break-word', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}
        />
      </div>

      <div className="px-4 py-3 border-t border-divider overflow-auto max-h-[45vh] bg-white/80 shrink-0">
        <FormatToolbar editorRef={editorRef} restoreSelection={restoreSelection} />
      </div>

      <div
        className="absolute top-0 bottom-0 cursor-col-resize hover:bg-primary/20 transition-colors z-50"
        style={{
          width: 6,
          [sidebarPosition === 'left' ? 'right' : 'left']: -3,
        }}
        onMouseDown={handleWidthDragStart}
      />
    </div>
  )
}
