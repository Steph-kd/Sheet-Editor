export type HorizontalAlign = 'left' | 'center' | 'right' | 'justify' | 'distribute'
export type VerticalAlign = 'top' | 'middle' | 'bottom'
export type ListType = 'none' | 'bullet' | 'numbered'

export interface CharFormats {
  fontFamily?: string
  fontSize?: number
  color?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  indentLevel?: number
}

export interface ParagraphFormats {
  textAlign?: HorizontalAlign
  verticalAlign?: VerticalAlign
  textIndent?: number
  listType?: ListType
}

export interface RichTextSegment {
  text: string
  formats: CharFormats
  image?: {
    src: string
    width?: number
    height?: number
  }
}

export interface CellData {
  segments: RichTextSegment[]
  paragraphFormats: ParagraphFormats
}

export interface Sheet {
  id: string
  name: string
  rowIds: string[]
  colIds: string[]
  columnWidths: Record<string, number>
  rowHeights: Record<string, number>
  columnLabels: Record<string, string>
  rowLabelFormats?: Record<string, CharFormats>
  colLabelFormats?: Record<string, CharFormats>
  cells: Record<string, CellData>
  createdAt: number
  updatedAt: number
}

export interface DocumentData {
  docId: string
  sheets: Sheet[]
  activeSheetId: string
  createdAt: number
  updatedAt: number
}

export interface SelectedCell {
  rowId: string
  colId: string
}

export const DEFAULT_COL_WIDTH = 120
export const DEFAULT_ROW_HEIGHT = 36
export const DEFAULT_FONT_FAMILY = '宋体'
export const DEFAULT_FONT_SIZE = 14
export const INITIAL_COL_COUNT = 5
export const INITIAL_ROW_COUNT = 1
export const MAX_HISTORY_STEPS = 20

export const FONT_OPTIONS = [
  { label: '宋体', value: '宋体' },
  { label: '黑体', value: '黑体' },
  { label: '仿宋', value: '仿宋' },
  { label: '楷体', value: '楷体' },
  { label: '方正小标宋简体', value: '方正小标宋简体' },
  { label: '华文中宋', value: '华文中宋' },
  { label: '微软雅黑', value: '微软雅黑' },
  { label: '思源黑体', value: '思源黑体' },
  { label: '等线', value: '等线' },
  { label: '隶书', value: '隶书' },
  { label: '华文行书', value: '华文行书' },
  { label: '华文新魏', value: '华文新魏' },
  { label: '华文细黑', value: '华文细黑' },
  { label: '方正舒体', value: '方正舒体' },
  { label: '幼圆', value: '幼圆' },
  { label: 'Calibri', value: 'Calibri' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Times New Roman', value: 'Times New Roman' },
  { label: 'Helvetica', value: 'Helvetica' },
  { label: 'Verdana', value: 'Verdana' },
  { label: 'Georgia', value: 'Georgia' },
  { label: 'Cambria', value: 'Cambria' },
  { label: 'Garamond', value: 'Garamond' },
  { label: 'Consolas', value: 'Consolas' },
  { label: 'Courier New', value: 'Courier New' },
]

export const FONT_SIZE_OPTIONS = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36]

export const PRESET_COLORS = [
  '#000000', '#333333', '#002060', '#843C0C',
  '#C00000', '#EE0000', '#ED7D31', '#0070C0',
  '#00B050', '#FFC000', '#7030A0', '#4472C4',
  '#00B0F0', '#92D050', '#AF7AC5', '#FFFFFF',
  '#757575', '#00B6A3', '#EC7063',
]

export const PRESET_COLOR_NAMES: Record<string, string> = {
  '#000000': '纯黑',
  '#333333': '深灰色',
  '#002060': '标准深蓝色',
  '#843C0C': '标准棕色',
  '#C00000': '深红色',
  '#EE0000': '标准红色',
  '#ED7D31': '标准橙色',
  '#0070C0': '标准蓝色',
  '#00B050': '标准绿色',
  '#FFC000': '标准黄色',
  '#7030A0': '标准紫色',
  '#4472C4': '标准蓝灰色',
  '#00B0F0': '标准青色',
  '#92D050': '标准浅绿',
  '#AF7AC5': '淡紫色',
  '#FFFFFF': '白色',
  '#757575': '中浅灰色',
  '#00B6A3': '标准青绿色',
  '#EC7063': '浅鲑鱼红',
}

export const SIDEBAR_BG_COLORS = [
  '#FFFFFF', '#F8F9FA', '#F0F4FF', '#FFF8F0',
  '#F0FFF4', '#FFF0F0', '#F8F0FF', '#F0FFFF',
  '#F5F5DC', '#E8E8E8', '#DCEEFB', '#FDE8D0',
]

export const DEFAULT_CHAR_FORMATS: CharFormats = {
  fontFamily: DEFAULT_FONT_FAMILY,
  fontSize: DEFAULT_FONT_SIZE,
  color: '#334155',
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  indentLevel: 0,
}

export const DEFAULT_PARAGRAPH_FORMATS: ParagraphFormats = {
  textAlign: 'left',
  verticalAlign: 'middle',
  textIndent: 0,
  listType: 'none',
}

export function createDefaultCellData(): CellData {
  return {
    segments: [],
    paragraphFormats: { ...DEFAULT_PARAGRAPH_FORMATS },
  }
}

export function cellKey(rowId: string, colId: string): string {
  return `${rowId}-${colId}`
}

export function getColLabel(index: number): string {
  let label = ''
  let n = index
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  }
  return label
}

export function getCellText(cell: CellData): string {
  return cell.segments.map(s => s.text).join('')
}

export function setCellText(cell: CellData, text: string): CellData {
  if (cell.segments.length === 0) {
    return {
      ...cell,
      segments: text ? [{ text, formats: { ...DEFAULT_CHAR_FORMATS } }] : [],
    }
  }
  const lastSeg = cell.segments[cell.segments.length - 1]
  return {
    ...cell,
    segments: text ? [{ text, formats: { ...lastSeg.formats } }] : [],
  }
}

export function createDefaultSheet(name: string): Sheet {
  const rowIds = Array.from({ length: INITIAL_ROW_COUNT }, () => generateId())
  const colIds = Array.from({ length: INITIAL_COL_COUNT }, () => generateId())
  const cells: Record<string, CellData> = {}
  const columnWidths: Record<string, number> = {}
  const rowHeights: Record<string, number> = {}

  rowIds.forEach(rowId => {
    rowHeights[rowId] = DEFAULT_ROW_HEIGHT
    colIds.forEach(colId => {
      cells[cellKey(rowId, colId)] = createDefaultCellData()
    })
  })
  colIds.forEach(colId => {
    columnWidths[colId] = DEFAULT_COL_WIDTH
  })

  return {
    id: generateId(),
    name,
    rowIds,
    colIds,
    columnWidths,
    rowHeights,
    columnLabels: {},
    cells,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36).slice(-4)
}

export function generateDocId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let result = 'doc_'
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export function segmentsToHtml(segments: RichTextSegment[]): string {
  if (segments.length === 0) return ''

  const paragraphs: { segments: RichTextSegment[] }[] = []
  let current: RichTextSegment[] = []

  for (const seg of segments) {
    const parts = seg.text.split('\n')
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) {
        paragraphs.push({ segments: current })
        current = []
      }
      if (parts[i]) {
        current.push({ text: parts[i], formats: { ...seg.formats }, image: seg.image ? { ...seg.image } : undefined })
      }
    }
  }
  if (current.length > 0) {
    paragraphs.push({ segments: current })
  }

  if (paragraphs.length === 0) return ''

  return paragraphs.map((para, pIdx) => {
    const indentLevel = para.segments.length > 0 ? (para.segments[0].formats.indentLevel || 0) : 0
    const marginLeft = indentLevel > 0 ? `margin-left:${indentLevel * 24}px;` : ''
    const content = para.segments.map(seg => {
      let style = ''
      if (seg.formats.bold) style += 'font-weight:bold;'
      if (seg.formats.italic) style += 'font-style:italic;'
      if (seg.formats.underline && seg.formats.strikethrough) style += 'text-decoration:underline line-through;'
      else if (seg.formats.underline) style += 'text-decoration:underline;'
      else if (seg.formats.strikethrough) style += 'text-decoration:line-through;'
      if (seg.formats.fontFamily) style += `font-family:${seg.formats.fontFamily};`
      if (seg.formats.fontSize) style += `font-size:${seg.formats.fontSize}px;`
      if (seg.formats.color) style += `color:${seg.formats.color};`
      const escapedText = seg.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      if (seg.image) {
        const imgStyle = `max-width:100%;height:auto;`
        return `<img src="${seg.image.src}" data-cell-image="true" style="${imgStyle}" />`
      }
      if (style) return `<span style="${style}">${escapedText}</span>`
      return escapedText
    }).join('')

    if (paragraphs.length === 1 && indentLevel === 0) return content

    const divStyle = marginLeft ? ` style="${marginLeft}"` : ''
    return `<div${divStyle}>${content || '<br/>'}</div>`
  }).join('')
}

export function htmlToSegments(html: string): RichTextSegment[] {
  const segments: RichTextSegment[] = []
  const parser = new DOMParser()
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html')
  const container = doc.body.firstChild as HTMLElement
  if (!container) return segments

  function walk(node: Node, inheritedFormats: CharFormats) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || ''
      if (text && text !== '\u200B') {
        segments.push({ text, formats: { ...inheritedFormats } })
      }
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const el = node as HTMLElement
    const formats = { ...inheritedFormats }
    const tag = el.tagName.toLowerCase()
    const style = el.style

    if (tag === 'b' || tag === 'strong' || style.fontWeight === 'bold' || parseInt(style.fontWeight) >= 700) formats.bold = true
    if (tag === 'i' || tag === 'em' || style.fontStyle === 'italic') formats.italic = true
    if (tag === 'u' || style.textDecoration?.includes('underline')) formats.underline = true
    if (tag === 's' || tag === 'del' || tag === 'strike' || style.textDecoration?.includes('line-through')) formats.strikethrough = true
    if (style.fontFamily) formats.fontFamily = style.fontFamily.replace(/['"]/g, '')
    else if (tag === 'font' || tag === 'FONT') {
      const face = el.getAttribute('face')
      if (face) formats.fontFamily = face.replace(/['"]/g, '')
    }
    if (style.fontSize) formats.fontSize = parseInt(style.fontSize)
    else if ((tag === 'font' || tag === 'FONT') && el.getAttribute('size')) {
      const sizeMap: Record<string, number> = { '1': 10, '2': 13, '3': 16, '4': 18, '5': 24, '6': 32, '7': 48 }
      formats.fontSize = sizeMap[el.getAttribute('size') || '3'] || 16
    }
    if (style.color) formats.color = style.color
    else if ((tag === 'font' || tag === 'FONT') && el.getAttribute('color')) {
      formats.color = el.getAttribute('color') || formats.color
    }

    if (tag === 'br') {
      segments.push({ text: '\n', formats: { ...inheritedFormats } })
      return
    }

    if (tag === 'img') {
      const src = el.getAttribute('src') || ''
      if (src) {
        segments.push({
          text: '\u200B',
          formats: { ...inheritedFormats },
          image: { src },
        })
      }
      return
    }

    if ((tag === 'div' || tag === 'p') && el.parentNode === container && segments.length > 0) {
      const lastSeg = segments[segments.length - 1]
      if (!lastSeg.text.endsWith('\n')) {
        segments.push({ text: '\n', formats: { ...inheritedFormats } })
      }
    }

    if ((tag === 'div' || tag === 'p') && style.marginLeft) {
      const ml = parseInt(style.marginLeft)
      if (ml > 0) formats.indentLevel = Math.round(ml / 24)
    }

    el.childNodes.forEach(child => walk(child, formats))
  }

  container.childNodes.forEach(child => walk(child, { ...DEFAULT_CHAR_FORMATS }))
  return mergeSegments(segments)
}

function mergeSegments(segments: RichTextSegment[]): RichTextSegment[] {
  if (segments.length === 0) return []
  const result: RichTextSegment[] = [segments[0]]
  for (let i = 1; i < segments.length; i++) {
    const prev = result[result.length - 1]
    const curr = segments[i]
    if (!prev.image && !curr.image && segmentsEqual(prev, curr)) {
      prev.text += curr.text
    } else {
      result.push({ text: curr.text, formats: { ...curr.formats }, image: curr.image ? { ...curr.image } : undefined })
    }
  }
  return result
}

function formatsEqual(a: CharFormats, b: CharFormats): boolean {
  return a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.strikethrough === b.strikethrough && a.fontFamily === b.fontFamily && a.fontSize === b.fontSize && a.color === b.color && a.indentLevel === b.indentLevel
}

function segmentsEqual(a: RichTextSegment, b: RichTextSegment): boolean {
  if (!formatsEqual(a.formats, b.formats)) return false
  if (!!a.image !== !!b.image) return false
  if (a.image && b.image && a.image.src !== b.image.src) return false
  return true
}

export type SyncStatus = 'synced' | 'pending' | 'conflict'

export interface SyncMetadata {
  docId: string
  syncStatus: SyncStatus
  lastSyncedAt: number | null
  userId: string | null
  isDeleted: boolean
  deletedAt: number | null
}

export function createDefaultSyncMetadata(docId: string): SyncMetadata {
  return {
    docId,
    syncStatus: 'synced',
    lastSyncedAt: null,
    userId: null,
    isDeleted: false,
    deletedAt: null,
  }
}
