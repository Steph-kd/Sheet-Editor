import * as XLSX from 'xlsx'
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, AlignmentType } from 'docx'
import { saveAs } from 'file-saver'
import { Sheet, CellData, RichTextSegment, cellKey, getCellText, CharFormats, DEFAULT_CHAR_FORMATS } from '@/types/table'

function isSheetEmpty(sheet: Sheet): boolean {
  return sheet.rowIds.every(rowId =>
    sheet.colIds.every(colId => {
      const cell = sheet.cells[cellKey(rowId, colId)]
      return !cell || getCellText(cell).trim() === ''
    })
  )
}

function charFormatsToXlsxStyle(fmt: CharFormats): any {
  const style: any = {}
  const font: any = {}
  if (fmt.bold) font.bold = true
  if (fmt.italic) font.italic = true
  if (fmt.underline) font.underline = true
  if (fmt.strikethrough) font.strike = true
  if (fmt.fontFamily) font.name = fmt.fontFamily
  if (fmt.fontSize) font.sz = fmt.fontSize
  if (fmt.color) font.color = { rgb: fmt.color.replace('#', '') }
  if (Object.keys(font).length > 0) style.font = font
  return style
}

export function exportToExcel(sheet: Sheet): void {
  if (isSheetEmpty(sheet)) {
    alert('当前表格为空，无法导出')
    return
  }

  const wb = XLSX.utils.book_new()
  const wsData: string[][] = []

  sheet.rowIds.forEach(rowId => {
    const row: string[] = []
    sheet.colIds.forEach(colId => {
      const cell = sheet.cells[cellKey(rowId, colId)]
      row.push(cell ? getCellText(cell) : '')
    })
    wsData.push(row)
  })

  const ws = XLSX.utils.aoa_to_sheet(wsData)

  ws['!cols'] = sheet.colIds.map(colId => ({
    wch: Math.round((sheet.columnWidths[colId] || 120) / 8)
  }))
  ws['!rows'] = sheet.rowIds.map(rowId => ({
    hpt: sheet.rowHeights[rowId] || 36
  }))

  Object.keys(ws).forEach(key => {
    if (key.startsWith('!')) return
    const cellRef = XLSX.utils.decode_cell(key)
    const rowId = sheet.rowIds[cellRef.r]
    const colId = sheet.colIds[cellRef.c]
    if (!rowId || !colId) return
    const cellData = sheet.cells[cellKey(rowId, colId)]
    if (!cellData || cellData.segments.length === 0) return

    const firstSeg = cellData.segments[0]
    if (firstSeg) {
      ws[key].s = charFormatsToXlsxStyle(firstSeg.formats)
    }

    const pf = cellData.paragraphFormats
    const alignment: any = {}
    if (pf.textAlign === 'center') alignment.horizontal = 'center'
    if (pf.textAlign === 'right') alignment.horizontal = 'right'
    if (pf.verticalAlign === 'top') alignment.vertical = 'top'
    if (pf.verticalAlign === 'bottom') alignment.vertical = 'bottom'
    if (Object.keys(alignment).length > 0) ws[key].s = { ...ws[key].s, alignment }
  })

  XLSX.utils.book_append_sheet(wb, ws, sheet.name)
  XLSX.writeFile(wb, `${sheet.name}.xlsx`)
}

export async function exportToWord(sheet: Sheet): Promise<void> {
  if (isSheetEmpty(sheet)) {
    alert('当前表格为空，无法导出')
    return
  }

  const rows: TableRow[] = sheet.rowIds.map(rowId => {
    const cells: TableCell[] = sheet.colIds.map(colId => {
      const cellData = sheet.cells[cellKey(rowId, colId)]
      const segments = cellData?.segments || []
      const pf = cellData?.paragraphFormats || {}

      const textRuns: TextRun[] = []

      if (pf.listType === 'bullet') {
        const plainText = cellData ? getCellText(cellData) : ''
        plainText.split('\n').forEach((line, i) => {
          textRuns.push(new TextRun({ text: '• ' + line }))
          if (i < plainText.split('\n').length - 1) textRuns.push(new TextRun({ text: '', break: 1 }))
        })
      } else if (pf.listType === 'numbered') {
        const plainText = cellData ? getCellText(cellData) : ''
        plainText.split('\n').forEach((line, i) => {
          textRuns.push(new TextRun({ text: `${i + 1}. ${line}` }))
          if (i < plainText.split('\n').length - 1) textRuns.push(new TextRun({ text: '', break: 1 }))
        })
      } else {
        segments.forEach((seg, idx) => {
          const lines = seg.text.split('\n')
          lines.forEach((line, lineIdx) => {
            const runOpts: any = {
              text: line,
              bold: seg.formats.bold || false,
              italics: seg.formats.italic || false,
              size: (seg.formats.fontSize || 14) * 2,
              font: seg.formats.fontFamily || '宋体',
            }
            if (seg.formats.underline) runOpts.underline = { type: 'single' as const }
            if (seg.formats.strikethrough) runOpts.strike = true
            if (seg.formats.color) runOpts.color = seg.formats.color.replace('#', '')
            textRuns.push(new TextRun(runOpts))
            if (lineIdx < lines.length - 1) textRuns.push(new TextRun({ text: '', break: 1 }))
          })
        })
      }

      let alignment = AlignmentType.LEFT as any
      if (pf.textAlign === 'center') alignment = AlignmentType.CENTER as any
      if (pf.textAlign === 'right') alignment = AlignmentType.RIGHT as any
      if (pf.textAlign === 'justify') alignment = AlignmentType.JUSTIFIED as any

      return new TableCell({
        children: [new Paragraph({
          children: textRuns,
          alignment,
          indent: pf.textIndent ? { left: pf.textIndent * 200 } : undefined,
        })],
        width: { size: sheet.columnWidths[sheet.colIds[0]] || 120, type: WidthType.DXA },
      })
    })
    return new TableRow({ children: cells })
  })

  const doc = new Document({
    sections: [{
      children: [new Table({ rows })],
    }],
  })

  const blob = await Packer.toBlob(doc)
  saveAs(blob, `${sheet.name}.docx`)
}
