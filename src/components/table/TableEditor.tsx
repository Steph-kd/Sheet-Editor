import React, { useRef, useCallback, useLayoutEffect, useState, useEffect } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { cellKey, getColLabel, CellData, CharFormats, DEFAULT_CHAR_FORMATS, getCellText } from '@/types/table'
import { PasteRowCommand, PasteColCommand } from '@/commands'
import { TableCell } from './TableCell'
import { AddRowButton } from './AddRowButton'
import { AddColButton } from './AddColButton'
import { DeleteRowBtn, DeleteColBtn } from './DeleteBtn'
import { useResize } from '@/hooks/useResize'
import { useFormatBrush } from '@/hooks/useFormatBrush'
import { Search, X, ChevronLeft, ChevronRight } from 'lucide-react'

const MAX_COL_WIDTH = 600
const SNAP_THRESHOLD = 15
const USER_RESIZED_KEY = 'etable-user-resized-cols'

function loadUserResizedCols(): Record<string, boolean> {
  try {
    const data = localStorage.getItem(USER_RESIZED_KEY)
    return data ? JSON.parse(data) : {}
  } catch {
    return {}
  }
}

function saveUserResizedCols(cols: Record<string, boolean>) {
  try {
    localStorage.setItem(USER_RESIZED_KEY, JSON.stringify(cols))
  } catch {}
}

const CellWrapper: React.FC<{
  rowId: string
  height: number
  data: CellData | undefined
  children: React.ReactNode
}> = ({ rowId, height, data, children }) => {
  const ref = useRef<HTMLDivElement>(null)
  const updateRowHeight = useTableStore(s => s.updateRowHeight)
  const dataStrRef = useRef('')

  useLayoutEffect(() => {
    const dataStr = JSON.stringify(data || null)
    const dataChanged = dataStrRef.current !== dataStr
    dataStrRef.current = dataStr
    if (dataChanged && ref.current) {
      const sh = ref.current.scrollHeight
      if (sh > 0) {
        const currentHeight = useTableStore.getState().getActiveSheet()?.rowHeights[rowId] || 36
        if (sh > currentHeight) {
          updateRowHeight(rowId, sh)
        }
      }
    }
  })

  return (
    <div ref={ref} style={{ height, overflow: 'hidden' }}>
      {children}
    </div>
  )
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  type: 'row' | 'col'
  id: string
  index: number
}

interface SearchMatch {
  rowId: string
  colId: string
  textOffset: number
  textLength: number
}

export const TableEditor: React.FC = () => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const setSelectedCell = useUIStore(s => s.setSelectedCell)
  const selectedRowId = useUIStore(s => s.selectedRowId)
  const selectedColId = useUIStore(s => s.selectedColId)
  const setSelectedRowId = useUIStore(s => s.setSelectedRowId)
  const setSelectedColId = useUIStore(s => s.setSelectedColId)
  const copiedData = useUIStore(s => s.copiedData)
  const showToast = useUIStore(s => s.showToast)
  const executeCommand = useTableStore(s => s.executeCommand)
  const insertRowAt = useTableStore(s => s.insertRowAt)
  const insertColAt = useTableStore(s => s.insertColAt)
  const updateColLabel = useTableStore(s => s.updateColLabel)
  const updateRowLabel = useTableStore(s => s.updateRowLabel)
  const updateHeaderStyle = useTableStore(s => s.updateHeaderStyle)
  const { onMouseDown } = useResize()
  const clickTimers = useRef<Record<string, { count: number; timer: ReturnType<typeof setTimeout> }>>({})

  const [userResizedCols, setUserResizedCols] = useState<Record<string, boolean>>(loadUserResizedCols)
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0, type: 'row', id: '', index: 0 })
  const [editingColId, setEditingColId] = useState<string | null>(null)
  const [editingLabel, setEditingLabel] = useState('')
  const [editingRowId, setEditingRowId] = useState<string | null>(null)
  const [editingRowLabel, setEditingRowLabel] = useState('')
  const [searchVisible, setSearchVisible] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([])
  const [searchIndex, setSearchIndex] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tableRef = useRef<HTMLDivElement>(null)

  const markUserResized = useCallback((colId: string) => {
    setUserResizedCols(prev => {
      if (prev[colId]) return prev
      const next = { ...prev, [colId]: true }
      saveUserResizedCols(next)
      return next
    })
  }, [])

  useEffect(() => {
    const handleStorage = () => setUserResizedCols(loadUserResizedCols())
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    if (!sheet) return
    const snapCols = sheet.colIds.filter(colId => {
      const w = sheet.columnWidths[colId]
      return w && Math.abs(w - MAX_COL_WIDTH) <= SNAP_THRESHOLD && w !== MAX_COL_WIDTH
    })
    if (snapCols.length > 0) {
      const update = useTableStore.getState().updateColumnWidth
      for (const colId of snapCols) update(colId, MAX_COL_WIDTH)
    }
  }, [sheet])

  const handleColResize = useCallback((colId: string, e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation()
    markUserResized(colId)
    onMouseDown('column', colId, e)
  }, [onMouseDown, markUserResized])

  const getEffectiveColWidth = useCallback((colId: string): number => {
    const rawWidth = sheet?.columnWidths[colId] || 120
    if (userResizedCols[colId]) return rawWidth
    return Math.min(rawWidth, MAX_COL_WIDTH)
  }, [sheet, userResizedCols])

  const getColDisplayLabel = useCallback((colId: string, index: number): string => {
    const labels = sheet?.colLabels ?? {}
    return labels[colId] || getColLabel(index)
  }, [sheet])

  const handlePasteRow = useCallback((targetRowId: string) => {
    if (!copiedData || copiedData.type !== 'row' || !sheet) return
    const newCells: Record<string, typeof sheet.cells[string]> = {}
    const srcColIds = copiedData.colIds || sheet.colIds
    sheet.colIds.forEach((colId, i) => {
      const srcColId = srcColIds[i]
      if (!srcColId) return
      const srcKey = cellKey(copiedData.rowId, srcColId)
      const srcData = copiedData.cells[srcKey]
      newCells[cellKey(targetRowId, colId)] = srcData ? JSON.parse(JSON.stringify(srcData)) : { segments: [], paragraphFormats: {} }
    })
    executeCommand(new PasteRowCommand(targetRowId, newCells, copiedData.rowHeight))
    showToast('整行粘贴成功')
    setSelectedRowId(null)
    useUIStore.getState().setCopiedData(null)
  }, [copiedData, sheet, executeCommand, showToast, setSelectedRowId])

  const handlePasteCol = useCallback((targetColId: string) => {
    if (!copiedData || copiedData.type !== 'col' || !sheet) return
    const newCells: Record<string, typeof sheet.cells[string]> = {}
    const srcRowIds = copiedData.rowIds || sheet.rowIds
    sheet.rowIds.forEach((rowId, i) => {
      const srcRowId = srcRowIds[i]
      if (!srcRowId) return
      const srcKey = cellKey(srcRowId, copiedData.colId)
      const srcData = copiedData.cells[srcKey]
      newCells[cellKey(rowId, targetColId)] = srcData ? JSON.parse(JSON.stringify(srcData)) : { segments: [], paragraphFormats: {} }
    })
    executeCommand(new PasteColCommand(targetColId, newCells, copiedData.colWidth))
    showToast('整列粘贴成功')
    setSelectedColId(null)
    useUIStore.getState().setCopiedData(null)
  }, [copiedData, sheet, executeCommand, showToast, setSelectedColId])

  const handleTripleClick = useCallback((type: 'row' | 'col', id: string) => {
    const key = `${type}-${id}`
    if (!clickTimers.current[key]) {
      clickTimers.current[key] = { count: 1, timer: setTimeout(() => { delete clickTimers.current[key] }, 500) }
    } else {
      clickTimers.current[key].count++
      if (clickTimers.current[key].count >= 3) {
        clearTimeout(clickTimers.current[key].timer)
        delete clickTimers.current[key]
        if (type === 'row') {
          if (copiedData?.type === 'row' && copiedData.rowId !== id) handlePasteRow(id)
          else { setSelectedRowId(id); showToast('已选中整行，可复制') }
        } else {
          if (copiedData?.type === 'col' && copiedData.colId !== id) handlePasteCol(id)
          else { setSelectedColId(id); showToast('已选中整列，可复制') }
        }
      }
    }
  }, [setSelectedRowId, setSelectedColId, showToast, copiedData, handlePasteRow, handlePasteCol])

  const handleContextMenu = useCallback((e: React.MouseEvent, type: 'row' | 'col', id: string, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    let x = e.clientX, y = e.clientY
    if (x + 180 > window.innerWidth) x = window.innerWidth - 180
    if (y + 160 > window.innerHeight) y = window.innerHeight - 160
    setCtxMenu({ visible: true, x, y, type, id, index })
  }, [])

  useEffect(() => {
    if (!ctxMenu.visible) return
    const close = () => setCtxMenu(prev => ({ ...prev, visible: false }))
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('click', close)
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', handleKey) }
  }, [ctxMenu.visible])

  const startEditColLabel = useCallback((colId: string) => {
    const labels = sheet?.colLabels ?? {}
    setEditingLabel(labels[colId] || '')
    setEditingColId(colId)
    setCtxMenu(prev => ({ ...prev, visible: false }))
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('[data-col-label-input]')
      if (input) { input.focus(); input.select() }
    }, 50)
  }, [sheet])

  const confirmEditColLabel = useCallback(() => {
    if (!editingColId || !sheet) return
    const trimmed = editingLabel.trim()
    if (!trimmed) {
      showToast('列名不能为空')
      return
    }
    const labels = sheet.colLabels ?? {}
    const duplicate = Object.entries(labels).some(([cid, lbl]) => cid !== editingColId && lbl === trimmed)
    if (duplicate) {
      showToast('列名已存在，请使用其他名称')
      return
    }
    updateColLabel(editingColId, trimmed)
    setEditingColId(null)
    setEditingLabel('')
  }, [editingColId, editingLabel, sheet, updateColLabel, showToast])

  const cancelEditColLabel = useCallback(() => {
    setEditingColId(null)
    setEditingLabel('')
  }, [])

  const resetColLabel = useCallback((colId: string) => {
    updateColLabel(colId, undefined)
    updateHeaderStyle(`col-${colId}`, undefined)
    setCtxMenu(prev => ({ ...prev, visible: false }))
    showToast('已重置列名')
  }, [updateColLabel, updateHeaderStyle, showToast])

  const getRowDisplayLabel = useCallback((rowId: string, index: number): string => {
    const labels = sheet?.rowLabels ?? {}
    return labels[rowId] || String(index + 1)
  }, [sheet])

  const startEditRowLabel = useCallback((rowId: string) => {
    const labels = sheet?.rowLabels ?? {}
    setEditingRowLabel(labels[rowId] || '')
    setEditingRowId(rowId)
    setCtxMenu(prev => ({ ...prev, visible: false }))
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('[data-row-label-input]')
      if (input) { input.focus(); input.select() }
    }, 50)
  }, [sheet])

  const confirmEditRowLabel = useCallback(() => {
    if (!editingRowId || !sheet) return
    const trimmed = editingRowLabel.trim()
    if (!trimmed) {
      showToast('行名不能为空')
      return
    }
    const labels = sheet.rowLabels ?? {}
    const duplicate = Object.entries(labels).some(([rid, lbl]) => rid !== editingRowId && lbl === trimmed)
    if (duplicate) {
      showToast('行名已存在，请使用其他名称')
      return
    }
    updateRowLabel(editingRowId, trimmed)
    setEditingRowId(null)
    setEditingRowLabel('')
  }, [editingRowId, editingRowLabel, sheet, updateRowLabel, showToast])

  const cancelEditRowLabel = useCallback(() => {
    setEditingRowId(null)
    setEditingRowLabel('')
  }, [])

  const resetRowLabel = useCallback((rowId: string) => {
    updateRowLabel(rowId, undefined)
    updateHeaderStyle(`row-${rowId}`, undefined)
    setCtxMenu(prev => ({ ...prev, visible: false }))
    showToast('已重置行名')
  }, [updateRowLabel, updateHeaderStyle, showToast])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        setSearchVisible(true)
        setTimeout(() => searchInputRef.current?.focus(), 50)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const doSearch = useCallback((text: string) => {
    if (!sheet || !text.trim()) { setSearchMatches([]); setSearchIndex(0); return }
    const lower = text.toLowerCase()
    const matches: SearchMatch[] = []
    for (const rowId of sheet.rowIds) {
      for (const colId of sheet.colIds) {
        const cell = sheet.cells[cellKey(rowId, colId)]
        if (!cell) continue
        const cellText = getCellText(cell)
        const lowerCell = cellText.toLowerCase()
        let offset = 0
        while (true) {
          const idx = lowerCell.indexOf(lower, offset)
          if (idx === -1) break
          matches.push({ rowId, colId, textOffset: idx, textLength: text.length })
          offset = idx + 1
        }
      }
    }
    setSearchMatches(matches)
    setSearchIndex(matches.length > 0 ? 0 : 0)
  }, [sheet])

  const onSearchInputChange = useCallback((value: string) => {
    setSearchText(value)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    searchDebounceRef.current = setTimeout(() => doSearch(value), 300)
  }, [doSearch])

  const closeSearch = useCallback(() => {
    setSearchVisible(false)
    setSearchText('')
    setSearchMatches([])
    setSearchIndex(0)
  }, [])

  const goToMatch = useCallback((idx: number) => {
    if (searchMatches.length === 0) return
    const newIdx = ((idx % searchMatches.length) + searchMatches.length) % searchMatches.length
    setSearchIndex(newIdx)
    const match = searchMatches[newIdx]
    const cellEl = document.querySelector(`[data-cell-row="${match.rowId}"][data-cell-col="${match.colId}"]`)
    if (cellEl) cellEl.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [searchMatches])

  useEffect(() => {
    if (!searchVisible || searchMatches.length === 0) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        goToMatch(searchIndex + (e.shiftKey ? -1 : 1))
      } else if (e.key === 'Escape') {
        closeSearch()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [searchVisible, searchMatches, searchIndex, goToMatch, closeSearch])

  if (!sheet) return <div className="flex-1 flex items-center justify-center text-weak">加载中...</div>

  const handleBgClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-cell]') || (e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('[data-row-header]') || (e.target as HTMLElement).closest('[data-col-header]')) return
    setSelectedCell(null)
  }

  const headerStyles = sheet.headerStyles ?? {}
  const currentMatch = searchMatches.length > 0 ? searchMatches[searchIndex] : null

  return (
    <div className="h-full overflow-auto relative" onClick={handleBgClick} ref={tableRef}>
      {searchVisible && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-50 bg-white/95 backdrop-blur-sm shadow-lg rounded-lg border border-gray-200 px-3 py-2 flex items-center gap-2" onClick={e => e.stopPropagation()}>
          <Search size={14} className="text-gray-400 shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchText}
            onChange={e => onSearchInputChange(e.target.value)}
            placeholder="搜索..."
            className="w-48 text-sm outline-none bg-transparent"
          />
          <span className="text-xs text-gray-400 whitespace-nowrap">
            {searchMatches.length > 0 ? `${searchIndex + 1}/${searchMatches.length}` : searchText ? '未找到' : ''}
          </span>
          <button onClick={() => goToMatch(searchIndex - 1)} className="p-1 rounded hover:bg-gray-100 text-gray-500" disabled={searchMatches.length === 0}><ChevronLeft size={14} /></button>
          <button onClick={() => goToMatch(searchIndex + 1)} className="p-1 rounded hover:bg-gray-100 text-gray-500" disabled={searchMatches.length === 0}><ChevronRight size={14} /></button>
          <button onClick={closeSearch} className="p-1 rounded hover:bg-gray-100 text-gray-500"><X size={14} /></button>
        </div>
      )}
      <table className="border-collapse" style={{ tableLayout: 'fixed' }}>
        <thead>
          <tr>
            <th className="sticky left-0 z-30 bg-gray-50 border border-divider text-xs text-weak font-normal select-none" style={{ width: 48, minWidth: 48, height: 32 }} />
            {sheet.colIds.map((colId, i) => {
              const isColSelected = selectedColId === colId
              const showPasteHint = copiedData?.type === 'col' && copiedData.colId !== colId
              const effectiveWidth = getEffectiveColWidth(colId)
              const colStyle = headerStyles[`col-${colId}`]
              const isEditing = editingColId === colId
              const isSearchMatchCol = currentMatch && currentMatch.colId === colId
              return (
                <th
                  key={colId}
                  data-col-header={colId}
                  className={`sticky top-0 z-20 border border-divider text-xs text-weak font-normal select-none group relative ${isColSelected ? 'bg-blue-100' : 'bg-gray-50'}`}
                  style={{ width: effectiveWidth, minWidth: effectiveWidth, height: 32 }}
                  onClick={() => handleTripleClick('col', colId)}
                  onContextMenu={e => handleContextMenu(e, 'col', colId, i)}
                  title={showPasteHint ? '点击三次粘贴整列' : undefined}
                >
                  <div className="flex items-center justify-center h-full" style={colStyle ? { fontFamily: colStyle.fontFamily, fontSize: colStyle.fontSize ? `${colStyle.fontSize}px` : undefined, color: colStyle.color, fontWeight: colStyle.bold ? 'bold' : undefined, fontStyle: colStyle.italic ? 'italic' : undefined, textDecoration: [colStyle.underline && 'underline', colStyle.strikethrough && 'line-through'].filter(Boolean).join(' ') || undefined } as React.CSSProperties : undefined}>
                    {isEditing ? (
                      <input
                        data-col-label-input="true"
                        type="text"
                        value={editingLabel}
                        onChange={e => setEditingLabel(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') confirmEditColLabel(); if (e.key === 'Escape') cancelEditColLabel() }}
                        onBlur={confirmEditColLabel}
                        className="w-full text-center text-xs outline-none border border-blue-400 rounded px-1 bg-white"
                        style={colStyle ? { fontFamily: colStyle.fontFamily, fontSize: colStyle.fontSize ? `${colStyle.fontSize}px` : undefined, color: colStyle.color } : undefined}
                      />
                    ) : (
                      <span className="truncate">{getColDisplayLabel(colId, i)}</span>
                    )}
                    <div className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DeleteColBtn colId={colId} />
                    </div>
                  </div>
                  <div className="resize-handle-col" onMouseDown={e => handleColResize(colId, e)} onTouchStart={e => handleColResize(colId, e)} />
                </th>
              )
            })}
            <th className="sticky top-0 z-20 bg-gray-50 border border-divider" style={{ width: 40, minWidth: 40, height: 32 }}>
              <AddColButton />
            </th>
          </tr>
        </thead>
        <tbody>
          {sheet.rowIds.map((rowId, ri) => {
            const height = sheet.rowHeights[rowId] || 36
            const isRowSelected = selectedRowId === rowId
            const showPasteHint = copiedData?.type === 'row' && copiedData.rowId !== rowId
            const rowStyle = headerStyles[`row-${rowId}`]
            const isEditingRow = editingRowId === rowId
            return (
              <tr key={rowId}>
                <td
                  data-row-header={rowId}
                  className={`sticky left-0 z-10 border border-divider text-xs text-weak text-center select-none group relative ${isRowSelected ? 'bg-blue-100' : 'bg-gray-50'}`}
                  style={{ width: 48, minWidth: 48, height, ...(rowStyle ? { fontFamily: rowStyle.fontFamily, fontSize: rowStyle.fontSize ? `${rowStyle.fontSize}px` : undefined, color: rowStyle.color, fontWeight: rowStyle.bold ? 'bold' : undefined, fontStyle: rowStyle.italic ? 'italic' : undefined, textDecoration: [rowStyle.underline && 'underline', rowStyle.strikethrough && 'line-through'].filter(Boolean).join(' ') || undefined } : {}) }}
                  onClick={() => handleTripleClick('row', rowId)}
                  onContextMenu={e => handleContextMenu(e, 'row', rowId, ri)}
                  title={showPasteHint ? '点击三次粘贴整行' : undefined}
                >
                  {isEditingRow ? (
                    <input
                      data-row-label-input="true"
                      type="text"
                      value={editingRowLabel}
                      onChange={e => setEditingRowLabel(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') confirmEditRowLabel(); if (e.key === 'Escape') cancelEditRowLabel() }}
                      onBlur={confirmEditRowLabel}
                      className="w-full text-center text-xs outline-none border border-blue-400 rounded px-1 bg-white"
                      style={rowStyle ? { fontFamily: rowStyle.fontFamily, fontSize: rowStyle.fontSize ? `${rowStyle.fontSize}px` : undefined, color: rowStyle.color } : undefined}
                    />
                  ) : (
                    <span className="truncate">{getRowDisplayLabel(rowId, ri)}</span>
                  )}
                  <div className="absolute bottom-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <DeleteRowBtn rowId={rowId} />
                  </div>
                  <div className="resize-handle-row" onMouseDown={e => { e.stopPropagation(); onMouseDown('row', rowId, e) }} onTouchStart={e => { e.stopPropagation(); onMouseDown('row', rowId, e) }} />
                </td>
                {sheet.colIds.map((colId, ci) => {
                  const data = sheet.cells[cellKey(rowId, colId)]
                  const effectiveWidth = getEffectiveColWidth(colId)
                  const isHighlighted = isRowSelected || selectedColId === colId
                  const isCurrentSearchMatch = currentMatch?.rowId === rowId && currentMatch?.colId === colId
                  return (
                    <td
                      key={colId}
                      data-cell="true"
                      data-cell-row={rowId}
                      data-cell-col={colId}
                      className={`border border-divider p-0 cell-break-word ${isHighlighted ? 'bg-blue-50/30' : ''}`}
                      style={{ width: effectiveWidth, minWidth: effectiveWidth, verticalAlign: 'top' }}
                    >
                      <CellWrapper rowId={rowId} height={height} data={data}>
                        <TableCell rowId={rowId} colId={colId} data={data} width={effectiveWidth} rowIndex={ri} colIndex={ci} searchHighlight={isCurrentSearchMatch ? { offset: currentMatch.textOffset, length: currentMatch.textLength } : undefined} />
                      </CellWrapper>
                    </td>
                  )
                })}
                <td className="border border-divider" style={{ width: 40, minWidth: 40, height }} />
              </tr>
            )
          })}
          <tr>
            <td className="sticky left-0 z-10 bg-gray-50 border border-divider" style={{ width: 48, minWidth: 48, height: 36 }} />
            <td colSpan={sheet.colIds.length + 1} className="border border-divider px-3" style={{ height: 36 }}>
              <AddRowButton />
            </td>
          </tr>
        </tbody>
      </table>
      {ctxMenu.visible && (
        <div
          className="fixed bg-white shadow-xl rounded-lg border border-gray-200 py-1 z-[99999] animate-fade-in"
          style={{ top: ctxMenu.y, left: ctxMenu.x, minWidth: 160 }}
          onClick={e => e.stopPropagation()}
        >
          {ctxMenu.type === 'row' && (
            <>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { startEditRowLabel(ctxMenu.id) }}>重命名</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { insertRowAt(ctxMenu.index); setCtxMenu(prev => ({ ...prev, visible: false })) }}>在上方插入一行</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { insertRowAt(ctxMenu.index + 1); setCtxMenu(prev => ({ ...prev, visible: false })) }}>在下方插入一行</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { resetRowLabel(ctxMenu.id) }}>重置行名</button>
            </>
          )}
          {ctxMenu.type === 'col' && (
            <>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { startEditColLabel(ctxMenu.id) }}>重命名</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { insertColAt(ctxMenu.index); setCtxMenu(prev => ({ ...prev, visible: false })) }}>在左侧插入一列</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { insertColAt(ctxMenu.index + 1); setCtxMenu(prev => ({ ...prev, visible: false })) }}>在右侧插入一列</button>
              <button className="w-full text-left text-sm px-4 py-2 hover:bg-blue-50 text-gray-700" onClick={() => { resetColLabel(ctxMenu.id) }}>重置列名</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
