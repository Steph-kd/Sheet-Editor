import { useTableStore } from '@/stores/useTableStore'
import { CellData, RichTextSegment, CharFormats, ParagraphFormats, cellKey, createDefaultCellData, DEFAULT_COL_WIDTH, DEFAULT_ROW_HEIGHT, generateId, getCellText, htmlToSegments, segmentsToHtml } from '@/types/table'
import { Command } from '@/types/command'

export class EditCellCommand implements Command {
  description = '编辑单元格'
  private rowId: string
  private colId: string
  private oldSegments: RichTextSegment[]
  private newSegments: RichTextSegment[]

  constructor(rowId: string, colId: string, oldSegments: RichTextSegment[], newSegments: RichTextSegment[]) {
    this.rowId = rowId
    this.colId = colId
    this.oldSegments = oldSegments.map(s => ({ ...s, formats: { ...s.formats } }))
    this.newSegments = newSegments.map(s => ({ ...s, formats: { ...s.formats } }))
  }

  execute() {
    useTableStore.getState().updateCellSegments(this.rowId, this.colId, this.newSegments)
  }

  undo() {
    useTableStore.getState().updateCellSegments(this.rowId, this.colId, this.oldSegments)
  }
}

export class FormatParagraphCommand implements Command {
  description = '段落格式设置'
  private rowId: string
  private colId: string
  private oldFormats: ParagraphFormats
  private newFormats: Partial<ParagraphFormats>

  constructor(rowId: string, colId: string, oldFormats: ParagraphFormats, newFormats: Partial<ParagraphFormats>) {
    this.rowId = rowId
    this.colId = colId
    this.oldFormats = { ...oldFormats }
    this.newFormats = newFormats
  }

  execute() {
    useTableStore.getState().updateCellParagraphFormats(this.rowId, this.colId, this.newFormats)
  }

  undo() {
    useTableStore.getState().updateCellParagraphFormats(this.rowId, this.colId, this.oldFormats)
  }
}

export class FormatCharCommand implements Command {
  description = '字符格式设置'
  private rowId: string
  private colId: string
  private oldSegments: RichTextSegment[]
  private newSegments: RichTextSegment[]

  constructor(rowId: string, colId: string, oldSegments: RichTextSegment[], newSegments: RichTextSegment[]) {
    this.rowId = rowId
    this.colId = colId
    this.oldSegments = oldSegments.map(s => ({ ...s, formats: { ...s.formats } }))
    this.newSegments = newSegments.map(s => ({ ...s, formats: { ...s.formats } }))
  }

  execute() {
    useTableStore.getState().updateCellSegments(this.rowId, this.colId, this.newSegments)
  }

  undo() {
    useTableStore.getState().updateCellSegments(this.rowId, this.colId, this.oldSegments)
  }
}

export class AddRowCommand implements Command {
  description = '添加行'
  private rowId: string = ''

  execute() {
    this.rowId = generateId()
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const newCells: Record<string, CellData> = {}
    sheet.colIds.forEach(colId => {
      newCells[cellKey(this.rowId, colId)] = createDefaultCellData()
    })
    const updated = {
      ...sheet,
      rowIds: [...sheet.rowIds, this.rowId],
      rowHeights: { ...sheet.rowHeights, [this.rowId]: DEFAULT_ROW_HEIGHT },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const remainingCells = { ...sheet.cells }
    sheet.colIds.forEach(colId => { delete remainingCells[cellKey(this.rowId, colId)] })
    const { [this.rowId]: _, ...restHeights } = sheet.rowHeights
    const updated = {
      ...sheet,
      rowIds: sheet.rowIds.filter(id => id !== this.rowId),
      rowHeights: restHeights,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}

export class DeleteRowCommand implements Command {
  description = '删除行'
  private rowId: string
  private rowIndex: number
  private rowHeight: number
  private cells: Record<string, CellData> = {}

  constructor(rowId: string) {
    this.rowId = rowId
    const sheet = useTableStore.getState().getActiveSheet()
    this.rowIndex = sheet?.rowIds.indexOf(rowId) ?? 0
    this.rowHeight = sheet?.rowHeights[rowId] ?? DEFAULT_ROW_HEIGHT
    if (sheet) {
      sheet.colIds.forEach(colId => {
        const key = cellKey(rowId, colId)
        if (sheet.cells[key]) this.cells[key] = JSON.parse(JSON.stringify(sheet.cells[key]))
      })
    }
  }

  execute() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const remainingCells = { ...sheet.cells }
    Object.keys(this.cells).forEach(k => delete remainingCells[k])
    const { [this.rowId]: _, ...restHeights } = sheet.rowHeights
    const updated = {
      ...sheet,
      rowIds: sheet.rowIds.filter(id => id !== this.rowId),
      rowHeights: restHeights,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const newRowIds = [...sheet.rowIds]
    newRowIds.splice(this.rowIndex, 0, this.rowId)
    const updated = {
      ...sheet,
      rowIds: newRowIds,
      rowHeights: { ...sheet.rowHeights, [this.rowId]: this.rowHeight },
      cells: { ...sheet.cells, ...this.cells },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}

export class AddColumnCommand implements Command {
  description = '添加列'
  private colId: string = ''

  execute() {
    this.colId = generateId()
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const newCells: Record<string, CellData> = {}
    sheet.rowIds.forEach(rowId => {
      newCells[cellKey(rowId, this.colId)] = createDefaultCellData()
    })
    const updated = {
      ...sheet,
      colIds: [...sheet.colIds, this.colId],
      columnWidths: { ...sheet.columnWidths, [this.colId]: DEFAULT_COL_WIDTH },
      cells: { ...sheet.cells, ...newCells },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const remainingCells = { ...sheet.cells }
    sheet.rowIds.forEach(rowId => { delete remainingCells[cellKey(rowId, this.colId)] })
    const { [this.colId]: _, ...restWidths } = sheet.columnWidths
    const updated = {
      ...sheet,
      colIds: sheet.colIds.filter(id => id !== this.colId),
      columnWidths: restWidths,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}

export class DeleteColumnCommand implements Command {
  description = '删除列'
  private colId: string
  private colIndex: number
  private colWidth: number
  private cells: Record<string, CellData> = {}

  constructor(colId: string) {
    this.colId = colId
    const sheet = useTableStore.getState().getActiveSheet()
    this.colIndex = sheet?.colIds.indexOf(colId) ?? 0
    this.colWidth = sheet?.columnWidths[colId] ?? DEFAULT_COL_WIDTH
    if (sheet) {
      sheet.rowIds.forEach(rowId => {
        const key = cellKey(rowId, colId)
        if (sheet.cells[key]) this.cells[key] = JSON.parse(JSON.stringify(sheet.cells[key]))
      })
    }
  }

  execute() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const remainingCells = { ...sheet.cells }
    Object.keys(this.cells).forEach(k => delete remainingCells[k])
    const { [this.colId]: _, ...restWidths } = sheet.columnWidths
    const updated = {
      ...sheet,
      colIds: sheet.colIds.filter(id => id !== this.colId),
      columnWidths: restWidths,
      cells: remainingCells,
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const newColIds = [...sheet.colIds]
    newColIds.splice(this.colIndex, 0, this.colId)
    const updated = {
      ...sheet,
      colIds: newColIds,
      columnWidths: { ...sheet.columnWidths, [this.colId]: this.colWidth },
      cells: { ...sheet.cells, ...this.cells },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}

export class ResizeCommand implements Command {
  description = '调整尺寸'
  private type: 'row' | 'column'
  private id: string
  private oldSize: number
  private newSize: number

  constructor(type: 'row' | 'column', id: string, oldSize: number, newSize: number) {
    this.type = type
    this.id = id
    this.oldSize = oldSize
    this.newSize = newSize
  }

  execute() {
    if (this.type === 'row') {
      useTableStore.getState().updateRowHeight(this.id, this.newSize)
    } else {
      useTableStore.getState().updateColumnWidth(this.id, this.newSize)
    }
  }

  undo() {
    if (this.type === 'row') {
      useTableStore.getState().updateRowHeight(this.id, this.oldSize)
    } else {
      useTableStore.getState().updateColumnWidth(this.id, this.oldSize)
    }
  }
}

export class PasteRowCommand implements Command {
  description = '粘贴整行'
  private targetRowId: string
  private oldCells: Record<string, CellData> = {}
  private oldRowHeight: number
  private newCells: Record<string, CellData>
  private newRowHeight: number = 0

  constructor(targetRowId: string, newCells: Record<string, CellData>, newRowHeight: number) {
    this.targetRowId = targetRowId
    this.newCells = JSON.parse(JSON.stringify(newCells))
    const sheet = useTableStore.getState().getActiveSheet()
    this.oldRowHeight = sheet?.rowHeights[targetRowId] ?? DEFAULT_ROW_HEIGHT
    if (sheet) {
      sheet.colIds.forEach(colId => {
        const key = cellKey(targetRowId, colId)
        const data = sheet.cells[key]
        if (data) this.oldCells[key] = JSON.parse(JSON.stringify(data))
      })
    }
  }

  execute() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const updated = {
      ...sheet,
      cells: { ...sheet.cells, ...this.newCells },
      rowHeights: { ...sheet.rowHeights, [this.targetRowId]: this.newRowHeight },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const cells = { ...sheet.cells }
    Object.keys(this.newCells).forEach(k => delete cells[k])
    Object.assign(cells, this.oldCells)
    const updated = {
      ...sheet,
      cells,
      rowHeights: { ...sheet.rowHeights, [this.targetRowId]: this.oldRowHeight },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}

export class PasteColCommand implements Command {
  description = '粘贴整列'
  private targetColId: string
  private oldCells: Record<string, CellData> = {}
  private oldColWidth: number
  private newCells: Record<string, CellData>
  private newColWidth: number = 0

  constructor(targetColId: string, newCells: Record<string, CellData>, newColWidth: number) {
    this.targetColId = targetColId
    this.newCells = JSON.parse(JSON.stringify(newCells))
    const sheet = useTableStore.getState().getActiveSheet()
    this.oldColWidth = sheet?.columnWidths[targetColId] ?? DEFAULT_COL_WIDTH
    if (sheet) {
      sheet.rowIds.forEach(rowId => {
        const key = cellKey(rowId, targetColId)
        const data = sheet.cells[key]
        if (data) this.oldCells[key] = JSON.parse(JSON.stringify(data))
      })
    }
  }

  execute() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const updated = {
      ...sheet,
      cells: { ...sheet.cells, ...this.newCells },
      columnWidths: { ...sheet.columnWidths, [this.targetColId]: this.newColWidth },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }

  undo() {
    const store = useTableStore.getState()
    const sheet = store.getActiveSheet()
    if (!sheet) return
    const cells = { ...sheet.cells }
    Object.keys(this.newCells).forEach(k => delete cells[k])
    Object.assign(cells, this.oldCells)
    const updated = {
      ...sheet,
      cells,
      columnWidths: { ...sheet.columnWidths, [this.targetColId]: this.oldColWidth },
      updatedAt: Date.now(),
    }
    const doc = store.document!
    const sheets = doc.sheets.map(s => s.id === sheet.id ? updated : s)
    useTableStore.setState({ document: { ...doc, sheets, updatedAt: Date.now() } })
  }
}
