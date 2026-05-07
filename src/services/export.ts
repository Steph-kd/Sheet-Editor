import * as XLSX from 'xlsx-js-style'
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, ImageRun, WidthType, AlignmentType } from 'docx'
import { saveAs } from 'file-saver'
import { Sheet, CellData, RichTextSegment, cellKey, getCellText, getColLabel, CharFormats, DEFAULT_CHAR_FORMATS } from '@/types/table'

function isSheetEmpty(sheet: Sheet): boolean {
  return sheet.rowIds.every(rowId =>
    sheet.colIds.every(colId => {
      const cell = sheet.cells[cellKey(rowId, colId)]
      return !cell || getCellText(cell).trim() === ''
    })
  )
}

function rgbToHex(rgb: string): string {
  if (!rgb) return '#000000'
  if (rgb.startsWith('#')) {
    const hex = rgb.replace('#', '')
    if (hex.length === 3) return '#' + hex.split('').map(c => c + c).join('').toUpperCase()
    if (hex.length === 6) return '#' + hex.toUpperCase()
    return '#000000'
  }
  const match = rgb.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (match) {
    const r = parseInt(match[1]).toString(16).padStart(2, '0')
    const g = parseInt(match[2]).toString(16).padStart(2, '0')
    const b = parseInt(match[3]).toString(16).padStart(2, '0')
    return `#${r}${g}${b}`.toUpperCase()
  }
  return '#000000'
}

function parseFontSize(cssSize: string | number | undefined): number {
  if (cssSize === undefined || cssSize === null) return 14
  if (typeof cssSize === 'number') return cssSize
  const num = parseInt(cssSize)
  return isNaN(num) ? 14 : num
}

function parseFontFamily(cssFont: string | undefined): string {
  if (!cssFont) return '宋体'
  const cleaned = cssFont.replace(/['"]/g, '')
  const first = cleaned.split(',')[0].trim()
  return first || '宋体'
}

function charFormatsToXlsxStyle(fmt: CharFormats): any {
  const style: any = {}
  const font: any = {}
  font.name = parseFontFamily(fmt.fontFamily)
  font.sz = parseFontSize(fmt.fontSize)
  const hexColor = rgbToHex(fmt.color || '#334155')
  font.color = { rgb: 'FF' + hexColor.replace('#', '') }
  if (fmt.bold) font.bold = true
  if (fmt.italic) font.italic = true
  if (fmt.underline) font.underline = true
  if (fmt.strikethrough) font.strike = true
  style.font = font
  return style
}

export function exportToExcel(sheet: Sheet): void {
  if (isSheetEmpty(sheet)) {
    alert('当前表格为空，无法导出')
    return
  }

  const wb = XLSX.utils.book_new()
  const wsData: string[][] = []

  const headerRow = sheet.colIds.map((colId, i) => (sheet.colLabels ?? {})[colId] || getColLabel(i))
  wsData.push(headerRow)

  sheet.rowIds.forEach(rowId => {
    const row: string[] = []
    sheet.colIds.forEach(colId => {
      const cell = sheet.cells[cellKey(rowId, colId)]
      if (cell) {
        const hasImage = cell.segments.some(s => s.image)
        const text = getCellText(cell)
        row.push(hasImage ? (text.replace(/\u200B/g, '').trim() ? text.replace(/\u200B/g, '') + '[图片]' : '[图片]') : text)
      } else {
        row.push('')
      }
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

  try {
    const headerCells: TableCell[] = sheet.colIds.map((colId, i) =>
       new TableCell({
         children: [new Paragraph({
           children: [new TextRun({
             text: (sheet.colLabels ?? {})[colId] || getColLabel(i),
             bold: true,
             size: 24,
             font: '宋体',
             color: '334155',
           })],
           alignment: AlignmentType.CENTER,
         })],
         width: { size: sheet.columnWidths[colId] || 120, type: WidthType.DXA },
       })
     )
    const headerRow = new TableRow({ children: headerCells })

    const rows: TableRow[] = sheet.rowIds.map(rowId => {
      const cells: TableCell[] = sheet.colIds.map(colId => {
        const cellData = sheet.cells[cellKey(rowId, colId)]
        const segments = cellData?.segments || []
        const pf = cellData?.paragraphFormats || {}

        const textRuns: TextRun[] = []

        if (pf.listType === 'bullet') {
          const plainText = cellData ? getCellText(cellData) : ''
          const segFormats = segments[0]?.formats || DEFAULT_CHAR_FORMATS
          plainText.split('\n').forEach((line, i) => {
            textRuns.push(new TextRun({
              text: '• ' + line,
              bold: segFormats.bold || false,
              italics: segFormats.italic || false,
              size: parseFontSize(segFormats.fontSize) * 2,
              font: parseFontFamily(segFormats.fontFamily),
              color: rgbToHex(segFormats.color || '#334155').replace('#', ''),
            }))
            if (i < plainText.split('\n').length - 1) textRuns.push(new TextRun({ text: '', break: 1 }))
          })
        } else if (pf.listType === 'numbered') {
          const plainText = cellData ? getCellText(cellData) : ''
          const segFormats = segments[0]?.formats || DEFAULT_CHAR_FORMATS
          plainText.split('\n').forEach((line, i) => {
            textRuns.push(new TextRun({
              text: `${i + 1}. ${line}`,
              bold: segFormats.bold || false,
              italics: segFormats.italic || false,
              size: parseFontSize(segFormats.fontSize) * 2,
              font: parseFontFamily(segFormats.fontFamily),
              color: rgbToHex(segFormats.color || '#334155').replace('#', ''),
            }))
            if (i < plainText.split('\n').length - 1) textRuns.push(new TextRun({ text: '', break: 1 }))
          })
        } else {
          segments.forEach((seg) => {
            if (seg.image) {
              try {
                const base64Data = seg.image.src.split(',')[1]
                if (base64Data) {
                  const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0))
                  const colWidth = sheet.columnWidths[colId] || 120
                  const imgWidth = Math.min(colWidth * 0.8 * 15, 480)
                  textRuns.push(new ImageRun({
                    data: imageBuffer,
                    transformation: { width: imgWidth, height: imgWidth * 0.75 },
                  }))
                  textRuns.push(new TextRun({ text: '', break: 1 }))
                }
              } catch {
                textRuns.push(new TextRun({ text: '[图片]', size: 14 }))
              }
              return
            }
            const lines = seg.text.split('\n')
            lines.forEach((line, lineIdx) => {
              const runOpts: any = {
                text: line,
                bold: seg.formats.bold || false,
                italics: seg.formats.italic || false,
                size: parseFontSize(seg.formats.fontSize) * 2,
                font: parseFontFamily(seg.formats.fontFamily),
                color: rgbToHex(seg.formats.color || '#334155').replace('#', ''),
              }
              if (seg.formats.underline) runOpts.underline = { type: 'single' as const }
              if (seg.formats.strikethrough) runOpts.strike = true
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
          width: { size: sheet.columnWidths[colId] || 120, type: WidthType.DXA },
        })
      })
      return new TableRow({ children: cells })
    })

    const doc = new Document({
      creator: '在线表格编辑器',
      description: sheet.name,
      sections: [{
        children: [new Table({ rows: [headerRow, ...rows] })],
      }],
    })

    const blob = await Packer.toBlob(doc)
    saveAs(blob, `${sheet.name}.docx`)
  } catch (e) {
    console.warn('导出Word失败:', e)
    alert('导出Word失败，请重试')
  }
}
