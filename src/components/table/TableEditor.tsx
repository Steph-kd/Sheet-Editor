import React, { useRef, useCallback, useLayoutEffect, useState, useEffect } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { cellKey, getColLabel, CellData, CharFormats } from '@/types/table'
import { PasteRowCommand, PasteColCommand } from '@/commands'
import { TableCell } from './TableCell'
import { AddRowButton } from './AddRowButton'
import { AddColButton } from './AddColButton'
import { DeleteRowBtn, DeleteColBtn } from './DeleteBtn'
import { useResize } from '@/hooks/useResize'
import { tryApplyLabelFormat } from '@/hooks/useFormatBrush'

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

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  type: 'row' | 'col'
  id: string
  index: number
}

const defaultContextMenu: ContextMenuState = { visible: false, x: 0, y: 0, type: 'row', id: '', index: 0 }

function charFormatsToStyle(formats: CharFormats): React.CSSProperties {
  const style: React.CSSProperties = {}
  if (formats.fontFamily) style.fontFamily = formats.fontFamily
  if (formats.fontSize) style.fontSize = formats.fontSize
  if (formats.color) style.color = formats.color
  if (formats.bold) style.fontWeight = 'bold'
  if (formats.italic) style.fontStyle = 'italic'
  if (formats.underline && formats.strikethrough) style.textDecoration = 'underline line-through'
  else if (formats.underline) style.textDecoration = 'underline'
  else if (formats.strikethrough) style.textDecoration = 'line-through'
  return style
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
  const addRowAtIndex = useTableStore(s => s.addRowAtIndex)
  const addColumnAtIndex = useTableStore(s => s.addColumnAtIndex)
  const updateColumnLabel = useTableStore(s => s.updateColumnLabel)
  const resetColumnLabel = useTableStore(s => s.resetColumnLabel)
  const updateRowLabelFormat = useTableStore(s => s.updateRowLabelFormat)
  const updateColLabelFormat = useTableStore(s => s.updateColLabelFormat)
  const { onMouseDown } = useResize()
  const clickTimers = useRef<Record<string, { count: number; timer: ReturnType<typeof setTimeout> }>>({})

  const [userResizedCols, setUserResizedCols] = useState<Record<string, boolean>>(loadUserResizedCols)
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(defaultContextMenu)
  const [editingColId, setEditingColId] = useState<string | null>(null)
  const [editingLabel, setEditingLabel] = useState('')
  const editInputRef = useRef<HTMLInputElement>(null)

  const markUserResized = useCallback((colId: string) => {
    setUserResizedCols(prev => {
      if (prev[colId]) return prev
      const next = { ...prev, [colId]: true }
      saveUserResizedCols(next)
      return next
    })
  }, [])

  useEffect(() => {
    const handleStorage = () => {
      setUserResizedCols(loadUserResizedCols())
    }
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
      for (const colId of snapCols) {
        update(colId, MAX_COL_WIDTH)
      }
    }
  }, [sheet])

  useEffect(() => {
    const close = () => setContextMenu(defaultContextMenu)
    window.addEventListener('click', close)
    window.addEventListener('scroll', close, true)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        if (editingColId) {
          setEditingColId(null)
          setEditingLabel('')
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', handleKey)
    }
  }, [editingColId])

  useEffect(() => {
    if (editingColId && editInputRef.current) {
      editInputRef.current.focus()
      editInputRef.current.select()
    }
  }, [editingColId])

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

  const getColDisplayName = useCallback((colId: string, index: number): string => {
    if (sheet?.columnLabels[colId]) return sheet.columnLabels[colId]
    return getColLabel(index)
  }, [sheet])

  const handleContextMenu = useCallback((e: React.MouseEvent, type: 'row' | 'col', id: string, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    const viewportX = Math.min(e.clientX, window.innerWidth - 180)
    const viewportY = Math.min(e.clientY, window.innerHeight - 200)
    setContextMenu({ visible: true, x: viewportX, y: viewportY, type, id, index })
  }, [])

  const handleStartEditLabel = useCallback((colId: string) => {
    const currentLabel = sheet?.columnLabels[colId] || ''
    setEditingColId(colId)
    setEditingLabel(currentLabel)
    setContextMenu(defaultContextMenu)
  }, [sheet])

  const handleFinishEditLabel = useCallback(() => {
    if (!editingColId) return
    const trimmed = editingLabel.trim()
    if (!trimmed) {
      showToast('列名不能为空')
      editInputRef.current?.focus()
      return
    }
    if (sheet) {
      const duplicate = sheet.colIds.some(cid => cid !== editingColId && sheet.columnLabels[cid] === trimmed)
      if (duplicate) {
        showToast('列名已存在，请使用其他名称')
        editInputRef.current?.focus()
        return
      }
    }
    updateColumnLabel(editingColId, trimmed)
    setEditingColId(null)
    setEditingLabel('')
  }, [editingColId, editingLabel, sheet, updateColumnLabel, showToast])

  const handleCancelEditLabel = useCallback(() => {
    setEditingColId(null)
    setEditingLabel('')
  }, [])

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
          if (copiedData?.type === 'row' && copiedData.rowId !== id) {
            handlePasteRow(id)
          } else {
            setSelectedRowId(id)
            showToast('已选中整行，可复制')
          }
        } else {
          if (copiedData?.type === 'col' && copiedData.colId !== id) {
            handlePasteCol(id)
          } else {
            setSelectedColId(id)
            showToast('已选中整列，可复制')
          }
        }
      }
    }
  }, [setSelectedRowId, setSelectedColId, showToast, copiedData, handlePasteRow, handlePasteCol])

  const handleHeaderClick = useCallback((e: React.MouseEvent, type: 'row' | 'col', id: string) => {
    const target = e.target as HTMLElement
    const applied = tryApplyLabelFormat(
      target,
      (rowId, formats) => updateRowLabelFormat(rowId, formats),
      (colId, formats) => updateColLabelFormat(colId, formats),
    )
    if (applied) return
    handleTripleClick(type, id)
  }, [updateRowLabelFormat, updateColLabelFormat, handleTripleClick])

  if (!sheet) return <div className="flex-1 flex items-center justify-center text-weak">加载中...</div>

  const handleBgClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-cell]') || (e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('[data-row-header]') || (e.target as HTMLElement).closest('[data-col-header]')) return
    setSelectedCell(null)
  }

  return (
    <div className="h-full overflow-auto relative" onClick={handleBgClick}>
      <table className="border-collapse" style={{ tableLayout: 'fixed' }}>
        <thead>
          <tr>
            <th className="sticky left-0 z-30 bg-gray-50 border border-divider text-xs text-weak font-normal select-none" style={{ width: 48, minWidth: 48, height: 32 }} />
            {sheet.colIds.map((colId, i) => {
              const isColSelected = selectedColId === colId
              const showPasteHint = copiedData?.type === 'col' && copiedData.colId !== colId
              const effectiveWidth = getEffectiveColWidth(colId)
              const isEditing = editingColId === colId
              const displayName = getColDisplayName(colId, i)
              const colFormat = sheet.colLabelFormats?.[colId]
              const colLabelStyle = colFormat ? charFormatsToStyle(colFormat) : undefined
              return (
                <th
                  key={colId}
                  data-col-header="true"
                  data-col-id={colId}
                  className={`sticky top-0 z-20 border border-divider text-xs text-weak font-normal select-none group relative ${isColSelected ? 'bg-blue-100' : 'bg-gray-50'}`}
                  style={{ width: effectiveWidth, minWidth: effectiveWidth, height: 32 }}
                  onClick={(e) => handleHeaderClick(e, 'col', colId)}
                  onContextMenu={e => handleContextMenu(e, 'col', colId, i)}
                  title={showPasteHint ? '点击三次粘贴整列' : undefined}
                >
                  <div className="flex items-center justify-center">
                    {isEditing ? (
                      <input
                        ref={editInputRef}
                        className="col-label-input"
                        value={editingLabel}
                        onChange={e => setEditingLabel(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') { e.preventDefault(); handleFinishEditLabel() }
                          if (e.key === 'Escape') { e.preventDefault(); handleCancelEditLabel() }
                        }}
                        onBlur={handleFinishEditLabel}
                        onClick={e => e.stopPropagation()}
                      />
                    ) : (
                      <span className="truncate max-w-full px-1" style={colLabelStyle}>{displayName}</span>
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
            const rowFormat = sheet.rowLabelFormats?.[rowId]
            const rowLabelStyle = rowFormat ? charFormatsToStyle(rowFormat) : undefined
            return (
              <tr key={rowId}>
                <td
                  data-row-header="true"
                  data-row-id={rowId}
                  className={`sticky left-0 z-10 border border-divider text-xs text-weak text-center select-none group relative ${isRowSelected ? 'bg-blue-100' : 'bg-gray-50'}`}
                  style={{ width: 48, minWidth: 48, height }}
                  onClick={(e) => handleHeaderClick(e, 'row', rowId)}
                  onContextMenu={e => handleContextMenu(e, 'row', rowId, ri)}
                  title={showPasteHint ? '点击三次粘贴整行' : undefined}
                >
                  <span style={rowLabelStyle}>{ri + 1}</span>
                  <div className="absolute bottom-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <DeleteRowBtn rowId={rowId} />
                  </div>
                  <div className="resize-handle-row" onMouseDown={e => { e.stopPropagation(); onMouseDown('row', rowId, e) }} onTouchStart={e => { e.stopPropagation(); onMouseDown('row', rowId, e) }} />
                </td>
                {sheet.colIds.map((colId, ci) => {
                  const data = sheet.cells[cellKey(rowId, colId)]
                  const effectiveWidth = getEffectiveColWidth(colId)
                  const isHighlighted = isRowSelected || selectedColId === colId
                  return (
                    <td
                      key={colId}
                      data-cell="true"
                      data-cell-key={cellKey(rowId, colId)}
                      className={`border border-divider p-0 cell-break-word ${isHighlighted ? 'bg-blue-50/30' : ''}`}
                      style={{ width: effectiveWidth, minWidth: effectiveWidth, verticalAlign: 'top' }}
                    >
                      <CellWrapper rowId={rowId} height={height} data={data}>
                        <TableCell rowId={rowId} colId={colId} data={data} width={effectiveWidth} rowIndex={ri} colIndex={ci} />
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

      {contextMenu.visible && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={e => e.stopPropagation()}
        >
          {contextMenu.type === 'row' && (
            <>
              <button className="context-menu-item" onClick={() => { addRowAtIndex(contextMenu.index); setContextMenu(defaultContextMenu) }}>
                在上方插入一行
              </button>
              <button className="context-menu-item" onClick={() => { addRowAtIndex(contextMenu.index + 1); setContextMenu(defaultContextMenu) }}>
                在下方插入一行
              </button>
            </>
          )}
          {contextMenu.type === 'col' && (
            <>
              <button className="context-menu-item" onClick={() => { handleStartEditLabel(contextMenu.id) }}>
                重命名
              </button>
              <button className="context-menu-item" onClick={() => { addColumnAtIndex(contextMenu.index); setContextMenu(defaultContextMenu) }}>
                在左侧插入一列
              </button>
              <button className="context-menu-item" onClick={() => { addColumnAtIndex(contextMenu.index + 1); setContextMenu(defaultContextMenu) }}>
                在右侧插入一列
              </button>
              {sheet.columnLabels[contextMenu.id] && (
                <button className="context-menu-item" onClick={() => { resetColumnLabel(contextMenu.id); setContextMenu(defaultContextMenu) }}>
                  重置列名
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
