import { create } from 'zustand'
import {
  DocumentData, Sheet, CellData, SelectedCell, RichTextSegment,
  CharFormats, ParagraphFormats,
  DEFAULT_COL_WIDTH, DEFAULT_ROW_HEIGHT,
  cellKey, generateId, createDefaultCellData, createDefaultSheet, getCellText
} from '@/types/table'
import { Command } from '@/types/command'
import { useHistoryStore } from './useHistoryStore'
import { useUIStore } from './useUIStore'

interface TableState {
  document: DocumentData | null
  docId: string

  initDocument: (docId: string, data: DocumentData | null) => void
  getActiveSheet: () => Sheet | null
  getCell: (rowId: string, colId: string) => CellData | undefined

  addSheet: () => void
  deleteSheet: (sheetId: string) => void
  renameSheet: (sheetId: string, name: string) => void
  switchSheet: (sheetId: string) => void

  addRow: () => void
  addColumn: () => void
  deleteRow: (rowId: string) => void
  deleteColumn: (colId: string) => void
  insertRowAt: (index: number) => string
  insertColAt: (index: number) => string

  updateCellSegments: (rowId: string, colId: string, segments: RichTextSegment[]) => void
  updateCellParagraphFormats: (rowId: string, colId: string, formats: Partial<ParagraphFormats>) => void
  updateRowHeight: (rowId: string, height: number) => void
  updateColumnWidth: (colId: string, width: number) => void
  updateColLabel: (colId: string, label: string | undefined) => void
  updateRowLabel: (rowId: string, label: string | undefined) => void
  updateHeaderStyle: (key: string, formats: CharFormats | undefined) => void

  setSelectedCell: (cell: SelectedCell | null) => void
  clearSelection: () => void

  executeCommand: (command: Command) => void
}

export const useTableStore = create<TableState>((set, get) => ({
  document: null,
  docId: '',

  initDocument: (docId, data) => {
    if (data) {
      set({ document: data, docId })
    } else {
      const sheet = createDefaultSheet('未命名表格')
      const newDoc: DocumentData = {
        docId,
        sheets: [sheet],
        activeSheetId: sheet.id,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      set({ document: newDoc, docId })
    }
  },

  getActiveSheet: () => {
    const { document } = get()
    if (!document) return null
    return document.sheets.find(s => s.id === document.activeSheetId) || null
  },

  getCell: (rowId, colId) => {
    const sheet = get().getActiveSheet()
    if (!sheet) return undefined
    return sheet.cells[cellKey(rowId, colId)]
  },

  addSheet: () => {
    const { document } = get()
    if (!document) return
    const num = document.sheets.length + 1
    const newSheet = createDefaultSheet(`未命名表格${num}`)
    set({
      document: {
        ...document,
        sheets: [...document.sheets, newSheet],
        activeSheetId: newSheet.id,
        updatedAt: Date.now(),
      },
    })
  },

  deleteSheet: (sheetId) => {
    const { document } = get()
    if (!document || document.sheets.length <= 1) return
    const filtered = document.sheets.filter(s => s.id !== sheetId)
    const newActive = document.activeSheetId === sheetId
      ? filtered[0].id
      : document.activeSheetId
    set({
      document: { ...document, sheets: filtered, activeSheetId: newActive, updatedAt: Date.now() },
    })
  },

  renameSheet: (sheetId, name) => {
    const { document } = get()
    if (!document) return
    const updated = document.sheets.map(s =>
      s.id === sheetId ? { ...s, name, updatedAt: Date.now() } : s
    )
    set({ document: { ...document, sheets: updated, updatedAt: Date.now() } })
  },

  switchSheet: (sheetId) => {
    const { document } = get()
    if (!document || document.activeSheetId === sheetId) return
    useHistoryStore.getState().switchHistoryContext(sheetId)
    useUIStore.getState().setSelectedRowId(null)
    useUIStore.getState().setSelectedColId(null)
    set({
      document: { ...document, activeSheetId: sheetId, updatedAt: Date.now() },
    })
  },

  addRow: () => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const newRowId = generateId()
    const newCells: Record<string, CellData> = {}
    sheet.colIds.forEach(colId => {
      newCells[cellKey(newRowId, colId)] = createDefaultCellData()
    })
    const updated = {
      ...sheet,
      rowIds: [...sheet.rowIds, newRowId],
      rowHeights: { ...sheet.rowHeights, [newRowId]: DEFAULT_ROW_HEIGHT },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  addColumn: () => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const newColId = generateId()
    const newCells: Record<string, CellData> = {}
    sheet.rowIds.forEach(rowId => {
      newCells[cellKey(rowId, newColId)] = createDefaultCellData()
    })
    const updated = {
      ...sheet,
      colIds: [...sheet.colIds, newColId],
      columnWidths: { ...sheet.columnWidths, [newColId]: DEFAULT_COL_WIDTH },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  deleteRow: (rowId) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document || sheet.rowIds.length <= 1) return
    const remainingCells = { ...sheet.cells }
    sheet.colIds.forEach(colId => { delete remainingCells[cellKey(rowId, colId)] })
    const { [rowId]: _, ...restHeights } = sheet.rowHeights
    const updated = {
      ...sheet,
      rowIds: sheet.rowIds.filter(id => id !== rowId),
      rowHeights: restHeights,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  deleteColumn: (colId) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document || sheet.colIds.length <= 1) return
    const remainingCells = { ...sheet.cells }
    sheet.rowIds.forEach(rowId => { delete remainingCells[cellKey(rowId, colId)] })
    const { [colId]: _, ...restWidths } = sheet.columnWidths
    const updated = {
      ...sheet,
      colIds: sheet.colIds.filter(id => id !== colId),
      columnWidths: restWidths,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateCellSegments: (rowId, colId, segments) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const key = cellKey(rowId, colId)
    const existing = sheet.cells[key] || createDefaultCellData()
    const updatedCell = { ...existing, segments }
    const updated = {
      ...sheet,
      cells: { ...sheet.cells, [key]: updatedCell },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateCellParagraphFormats: (rowId, colId, formats) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const key = cellKey(rowId, colId)
    const existing = sheet.cells[key] || createDefaultCellData()
    const updatedCell = {
      ...existing,
      paragraphFormats: { ...existing.paragraphFormats, ...formats },
    }
    const updated = {
      ...sheet,
      cells: { ...sheet.cells, [key]: updatedCell },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateRowHeight: (rowId, height) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const updated = {
      ...sheet,
      rowHeights: { ...sheet.rowHeights, [rowId]: height },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateColumnWidth: (colId, width) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const updated = {
      ...sheet,
      columnWidths: { ...sheet.columnWidths, [colId]: width },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  insertRowAt: (index) => {
    const newRowId = generateId()
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return newRowId
    const newCells: Record<string, CellData> = {}
    sheet.colIds.forEach(colId => {
      newCells[cellKey(newRowId, colId)] = createDefaultCellData()
    })
    const newRowIds = [...sheet.rowIds]
    newRowIds.splice(index, 0, newRowId)
    const updated = {
      ...sheet,
      rowIds: newRowIds,
      rowHeights: { ...sheet.rowHeights, [newRowId]: DEFAULT_ROW_HEIGHT },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
    return newRowId
  },

  insertColAt: (index) => {
    const newColId = generateId()
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return newColId
    const newCells: Record<string, CellData> = {}
    sheet.rowIds.forEach(rowId => {
      newCells[cellKey(rowId, newColId)] = createDefaultCellData()
    })
    const newColIds = [...sheet.colIds]
    newColIds.splice(index, 0, newColId)
    const updated = {
      ...sheet,
      colIds: newColIds,
      columnWidths: { ...sheet.columnWidths, [newColId]: DEFAULT_COL_WIDTH },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
    return newColId
  },

  updateColLabel: (colId, label) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const colLabels = { ...(sheet.colLabels ?? {}) }
    if (label === undefined) {
      delete colLabels[colId]
    } else {
      colLabels[colId] = label
    }
    const updated = { ...sheet, colLabels, updatedAt: Date.now() }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateRowLabel: (rowId, label) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const rowLabels = { ...(sheet.rowLabels ?? {}) }
    if (label === undefined) {
      delete rowLabels[rowId]
    } else {
      rowLabels[rowId] = label
    }
    const updated = { ...sheet, rowLabels, updatedAt: Date.now() }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  updateHeaderStyle: (key, formats) => {
    const sheet = get().getActiveSheet()
    const { document } = get()
    if (!sheet || !document) return
    const headerStyles = { ...(sheet.headerStyles ?? {}) }
    if (formats === undefined) {
      delete headerStyles[key]
    } else {
      headerStyles[key] = formats
    }
    const updated = { ...sheet, headerStyles, updatedAt: Date.now() }
    const sheets = document.sheets.map(s => s.id === sheet.id ? updated : s)
    set({ document: { ...document, sheets, updatedAt: Date.now() } })
  },

  setSelectedCell: (cell) => {
    useUIStore.getState().setSelectedCell(cell)
  },

  clearSelection: () => {
    useUIStore.getState().setSelectedCell(null)
  },

  executeCommand: (command) => {
    command.execute()
    useHistoryStore.getState().pushCommand(command)
  },
}))
