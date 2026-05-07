import React from 'react'
import { CellData, RichTextSegment, cellKey, getCellText, DEFAULT_CHAR_FORMATS, createDefaultCellData } from '@/types/table'
import { useUIStore } from '@/stores/useUIStore'
import { useTableStore } from '@/stores/useTableStore'
import { FormatCharCommand } from '@/commands'
import { getFormatBrushState, consumeFormatBrush } from '@/hooks/useFormatBrush'

interface TableCellProps {
  rowId: string
  colId: string
  data: CellData | undefined
  width: number
  rowIndex: number
  colIndex: number
  searchHighlight?: { offset: number; length: number } | undefined
}

const areEqual = (prev: TableCellProps, next: TableCellProps) => {
  return prev.rowId === next.rowId &&
    prev.colId === next.colId &&
    prev.data === next.data &&
    prev.width === next.width &&
    prev.rowIndex === next.rowIndex &&
    prev.colIndex === next.colIndex &&
    prev.searchHighlight?.offset === next.searchHighlight?.offset &&
    prev.searchHighlight?.length === next.searchHighlight?.length
}

export const TableCell: React.FC<TableCellProps> = React.memo(({ rowId, colId, data, width, rowIndex, colIndex, searchHighlight }) => {
  const selectedCell = useUIStore(s => s.selectedCell)
  const setSelectedCell = useUIStore(s => s.setSelectedCell)
  const setSidebarPosition = useUIStore(s => s.setSidebarPosition)
  const isMobile = useUIStore(s => s.isMobile)
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const isSelected = selectedCell?.rowId === rowId && selectedCell?.colId === colId

  const handleClick = () => {
    const brushState = getFormatBrushState()
    if (brushState.isActive) {
      const formats = consumeFormatBrush()
      if (formats) {
        const currentSheet = useTableStore.getState().getActiveSheet()
        if (currentSheet) {
          const cellData = currentSheet.cells[cellKey(rowId, colId)] || createDefaultCellData()
          const oldSegments = cellData.segments.map(s => ({ ...s, formats: { ...s.formats } }))
          const newSegments = cellData.segments.map(s => ({
            ...s,
            formats: { ...s.formats, ...formats },
          }))
          executeCommand(new FormatCharCommand(rowId, colId, oldSegments, newSegments))
        }
        if (!brushState.isPersistent) {
          window.dispatchEvent(new CustomEvent('formatbrush-consumed'))
        }
      }
    }
    setSelectedCell({ rowId, colId })
    if (sheet && !isMobile) {
      const totalCols = sheet.colIds.length
      const threshold = Math.ceil(totalCols / 2) - 1
      setSidebarPosition(colIndex <= threshold ? 'left' : 'right')
    }
  }

  const pf = data?.paragraphFormats || {}
  const segments = data?.segments || []
  const valign = pf.verticalAlign || 'middle'

  const cellStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    padding: '4px 8px',
    textAlign: pf.textAlign as any || 'left',
    textIndent: pf.textIndent ? `${pf.textIndent * 20}px` : undefined,
    justifyContent: valign === 'top' ? 'flex-start' : valign === 'bottom' ? 'flex-end' : 'center',
    ...(!isSelected ? {} : { borderLeft: '2px solid #4080FF' }),
  }

  const renderContent = () => {
    const plainText = getCellText(data || { segments: [], paragraphFormats: {} })
    const hasImage = segments.some(s => s.image)
    if (!plainText && !hasImage) return null
    return <div className="cell-inner-content" style={{ width: '100%', whiteSpace: 'pre-wrap' }}><RichSpan segments={segments} searchHighlight={searchHighlight} /></div>
  }

  return (
    <div
      className={`relative cursor-cell transition-colors duration-150
        ${isSelected ? 'bg-cell-selected' : 'hover:bg-cell-hover'}`}
      style={cellStyle}
      onClick={handleClick}
    >
      {renderContent()}
    </div>
  )
}, areEqual)

TableCell.displayName = 'TableCell'

const RichSpan: React.FC<{ segments: RichTextSegment[]; searchHighlight?: { offset: number; length: number } | undefined }> = React.memo(({ segments, searchHighlight }) => {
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

  if (paragraphs.length === 0) return null

  return (
    <>
      {paragraphs.map((para, pIdx) => {
        const indentLevel = para.segments.length > 0 ? (para.segments[0].formats.indentLevel || 0) : 0
        return (
          <div key={pIdx} style={indentLevel > 0 ? { marginLeft: indentLevel * 24 } : undefined}>
            {para.segments.length > 0 ? para.segments.map((seg, i) => {
              if (seg.image) {
                return <img key={i} src={seg.image.src} className="cell-image" />
              }
              const style: React.CSSProperties = {}
              if (seg.formats.bold) style.fontWeight = 'bold'
              if (seg.formats.italic) style.fontStyle = 'italic'
              if (seg.formats.underline && seg.formats.strikethrough) style.textDecoration = 'underline line-through'
              else if (seg.formats.underline) style.textDecoration = 'underline'
              else if (seg.formats.strikethrough) style.textDecoration = 'line-through'
              if (seg.formats.fontFamily) style.fontFamily = seg.formats.fontFamily
              if (seg.formats.fontSize) style.fontSize = `${seg.formats.fontSize}px`
              if (seg.formats.color) style.color = seg.formats.color
              if (searchHighlight) {
                const plainText = getCellText({ segments, paragraphFormats: {} })
                let charOffset = 0
                const elements: React.ReactNode[] = []
                const beforeSeg = segments.slice(0, segments.indexOf(seg)).reduce((acc, s) => acc + s.text.replace(/\n/g, '').length, 0)
                for (let ci = 0; ci < seg.text.length; ci++) {
                  const globalOffset = beforeSeg + ci
                  if (globalOffset >= searchHighlight.offset && globalOffset < searchHighlight.offset + searchHighlight.length) {
                    elements.push(<mark key={`h${ci}`} className="search-highlight">{seg.text[ci]}</mark>)
                  } else {
                    elements.push(<span key={`t${ci}`}>{seg.text[ci]}</span>)
                  }
                }
                return <span key={i} style={style}>{elements}</span>
              }
              return <span key={i} style={style}>{seg.text}</span>
            }) : <br />}
          </div>
        )
      })}
    </>
  )
})

RichSpan.displayName = 'RichSpan'
