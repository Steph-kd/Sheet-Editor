import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { FormatParagraphCommand, FormatCharCommand } from '@/commands'
import { cellKey, FONT_OPTIONS, PRESET_COLORS, PRESET_COLOR_NAMES, SIDEBAR_BG_COLORS, FONT_SIZE_OPTIONS, createDefaultCellData, htmlToSegments, segmentsToHtml, RichTextSegment, CharFormats, DEFAULT_CHAR_FORMATS, getCellText } from '@/types/table'
import { Tooltip } from '@/components/common/Tooltip'
import { useFormatBrush } from '@/hooks/useFormatBrush'
import { SyncButton } from '@/components/common/SyncButton'
import { ShirtIcon } from '@/components/layout/TitleBar'
import {
  Bold, Italic, Underline, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  ArrowUp, Minus, ArrowDown,
  IndentDecrease, IndentIncrease,
  List, ListOrdered,
  Type, Palette, Paintbrush,
  ChevronDown, ImageIcon
} from 'lucide-react'

interface FormatToolbarProps {
  editorRef: React.RefObject<HTMLDivElement | null>
  restoreSelection: () => void
}

function saveSelectionOffsets(editor: HTMLElement): { start: number; end: number } | null {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) return null
  const range = sel.getRangeAt(0)
  const preRange = document.createRange()
  preRange.selectNodeContents(editor)
  preRange.setEnd(range.startContainer, range.startOffset)
  const start = preRange.toString().length
  preRange.selectNodeContents(editor)
  preRange.setEnd(range.endContainer, range.endOffset)
  const end = preRange.toString().length
  return { start, end }
}

function restoreSelectionOffsets(editor: HTMLElement, offsets: { start: number; end: number } | null) {
  if (!offsets) return
  try {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null)
    let currentOffset = 0
    let startNode: Text | null = null
    let startNodeOffset = 0
    let endNode: Text | null = null
    let endNodeOffset = 0
    let node: Node | null
    while ((node = walker.nextNode())) {
      const textNode = node as Text
      const nodeLength = textNode.textContent?.length || 0
      if (!startNode && currentOffset + nodeLength >= offsets.start) {
        startNode = textNode
        startNodeOffset = offsets.start - currentOffset
      }
      if (currentOffset + nodeLength >= offsets.end) {
        endNode = textNode
        endNodeOffset = offsets.end - currentOffset
        break
      }
      currentOffset += nodeLength
    }
    if (startNode && endNode) {
      const range = document.createRange()
      range.setStart(startNode, startNodeOffset)
      range.setEnd(endNode, endNodeOffset)
      const sel = window.getSelection()
      if (sel) {
        sel.removeAllRanges()
        sel.addRange(range)
      }
    }
  } catch {}
}

function findEditorElement(node: Node): HTMLElement | null {
  let el = node.nodeType === Node.ELEMENT_NODE ? node as HTMLElement : node.parentElement
  while (el && !el.isContentEditable) el = el.parentElement
  return el
}

function applyStyleToRange(range: Range, styleProp: string, styleValue: string) {
  if (range.collapsed) return
  const editor = findEditorElement(range.commonAncestorContainer)
  if (!editor) return
  const textNodes: Text[] = []
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null)
  let node: Node | null
  while ((node = walker.nextNode())) {
    if (range.intersectsNode(node) && node.textContent) {
      textNodes.push(node as Text)
    }
  }
  for (const textNode of textNodes) {
    const parent = textNode.parentElement
    if (!parent) continue
    const startOffset = textNode === range.startContainer ? range.startOffset : 0
    const endOffset = textNode === range.endContainer ? range.endOffset : (textNode.textContent?.length || 0)
    if (startOffset >= endOffset) continue
    const textContent = textNode.textContent || ''
    const isFullySelected = startOffset === 0 && endOffset === textContent.length
    if (isFullySelected && parent.tagName === 'SPAN' && parent.childNodes.length === 1 && parent.style.getPropertyValue(styleProp) !== '') {
      parent.style.setProperty(styleProp, styleValue)
    } else {
      const before = textContent.substring(0, startOffset)
      const selected = textContent.substring(startOffset, endOffset)
      const after = textContent.substring(endOffset)
      const newSpan = document.createElement('span')
      if (parent.tagName === 'SPAN' && parent.style.cssText) {
        newSpan.style.cssText = parent.style.cssText
      }
      newSpan.style.setProperty(styleProp, styleValue)
      newSpan.textContent = selected
      const parentEl = textNode.parentNode!
      if (before) parentEl.insertBefore(document.createTextNode(before), textNode)
      parentEl.insertBefore(newSpan, textNode)
      if (after) parentEl.insertBefore(document.createTextNode(after), textNode)
      parentEl.removeChild(textNode)
    }
  }
}

function adjustFontSizeInRange(range: Range, delta: number) {
  if (range.collapsed) return
  const editor = findEditorElement(range.commonAncestorContainer)
  if (!editor) return
  const textNodes: Text[] = []
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null)
  let node: Node | null
  while ((node = walker.nextNode())) {
    if (range.intersectsNode(node) && node.textContent) {
      textNodes.push(node as Text)
    }
  }
  for (const textNode of textNodes) {
    const parent = textNode.parentElement
    if (!parent) continue
    const startOffset = textNode === range.startContainer ? range.startOffset : 0
    const endOffset = textNode === range.endContainer ? range.endOffset : (textNode.textContent?.length || 0)
    if (startOffset >= endOffset) continue
    const textContent = textNode.textContent || ''
    const isFullySelected = startOffset === 0 && endOffset === textContent.length
    if (isFullySelected && parent.tagName === 'SPAN' && parent.childNodes.length === 1) {
      const currentSize = parseInt(parent.style.fontSize) || 14
      const newSize = Math.max(8, Math.min(72, currentSize + delta))
      parent.style.fontSize = `${newSize}px`
    } else {
      const before = textContent.substring(0, startOffset)
      const selected = textContent.substring(startOffset, endOffset)
      const after = textContent.substring(endOffset)
      const newSpan = document.createElement('span')
      if (parent.tagName === 'SPAN' && parent.style.cssText) {
        newSpan.style.cssText = parent.style.cssText
      }
      const currentSize = parseInt(newSpan.style.fontSize) || parseInt(getComputedStyle(parent).fontSize) || 14
      const newSize = Math.max(8, Math.min(72, currentSize + delta))
      newSpan.style.fontSize = `${newSize}px`
      newSpan.textContent = selected
      const parentEl = textNode.parentNode!
      if (before) parentEl.insertBefore(document.createTextNode(before), textNode)
      parentEl.insertBefore(newSpan, textNode)
      if (after) parentEl.insertBefore(document.createTextNode(after), textNode)
      parentEl.removeChild(textNode)
    }
  }
}

function insertListMarkers(range: Range, listType: 'bullet' | 'numbered') {
  const editor = findEditorElement(range.commonAncestorContainer)
  if (!editor) return

  const insertPoints: { parent: Node; refChild: Node }[] = []

  function walk(node: Node, atLineStart: boolean): boolean {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text
      if (atLineStart && textNode.textContent && textNode.textContent.replace(/\u200B/g, '').length > 0) {
        if (range.intersectsNode(textNode)) {
          const ep = textNode.parentElement
          if (ep && ep.getAttribute('data-list-marker') !== 'true') {
            insertPoints.push({ parent: textNode.parentNode!, refChild: textNode })
          }
        }
      }
      if (textNode.textContent && textNode.textContent.replace(/\u200B/g, '').length > 0) return false
      return atLineStart
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return atLineStart
    const el = node as HTMLElement

    if (el.getAttribute('data-list-marker') === 'true') return false

    if (el.tagName === 'BR') return true

    let childAtLineStart = atLineStart
    for (let i = 0; i < el.childNodes.length; i++) {
      childAtLineStart = walk(el.childNodes[i], childAtLineStart)
    }

    if (el.tagName === 'DIV' || el.tagName === 'P') return true

    return childAtLineStart
  }

  walk(editor, true)

  let counter = 0
  for (const ip of insertPoints) {
    const prefix = listType === 'bullet' ? '• ' : `${++counter}. `
    const markerSpan = document.createElement('span')
    markerSpan.setAttribute('data-list-marker', 'true')
    markerSpan.textContent = prefix
    const refElement = ip.refChild as Text
    const parentEl = refElement.parentElement
    if (parentEl) {
      const computedStyle = window.getComputedStyle(parentEl)
      const fontFamily = computedStyle.fontFamily
      const fontSize = computedStyle.fontSize
      const color = computedStyle.color
      if (fontFamily) markerSpan.style.fontFamily = fontFamily
      if (fontSize) markerSpan.style.fontSize = fontSize
      if (color) markerSpan.style.color = color
    }
    ip.parent.insertBefore(markerSpan, ip.refChild)
  }
}

function removeListMarkers(editor: HTMLElement) {
  const markerSpans = editor.querySelectorAll('[data-list-marker]')
  markerSpans.forEach(span => span.remove())

  const textNodes: Text[] = []
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null)
  let node: Node | null
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text)
  }
  for (const textNode of textNodes) {
    const text = textNode.textContent || ''
    if (text.startsWith('• ')) {
      textNode.textContent = text.substring(2)
    } else {
      const numberedMatch = text.match(/^(\d+\.\s)/)
      if (numberedMatch) {
        textNode.textContent = text.substring(numberedMatch[1].length)
      }
    }
    if (!textNode.textContent) {
      textNode.parentNode?.removeChild(textNode)
    }
  }

  const emptySpans = editor.querySelectorAll('span:empty')
  emptySpans.forEach(span => span.remove())
}

const preventBlur = (e: React.MouseEvent) => { e.preventDefault() }

interface DropdownProps {
  value: string
  options: { label: string; value: string }[]
  onChange: (value: string) => void
  width?: number | string
  displayValue?: string
}

const Dropdown: React.FC<DropdownProps> = ({ value, options, onChange, width, displayValue }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const [panelPos, setPanelPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open && ref.current) {
      const btnRect = ref.current.getBoundingClientRect()
      let top = btnRect.bottom + 2
      let left = btnRect.left
      const panelWidth = width && typeof width === 'number' ? width : 140
      if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8
      if (left < 8) left = 8
      if (top + 240 > window.innerHeight - 8) top = btnRect.top - 242
      if (top < 8) top = 8
      setPanelPos({ top, left })
    }
  }, [open, width])

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        if (listRef.current) {
          const items = listRef.current.querySelectorAll('[data-value]')
          items.forEach(item => {
            if ((item as HTMLElement).dataset.value === value) item.scrollIntoView({ block: 'nearest' })
          })
        }
      })
    }
  }, [open, value])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (open && ref.current && !ref.current.contains(e.target as Node)) {
        const panel = document.getElementById('format-dropdown-panel')
        if (panel && panel.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const label = displayValue || options.find(o => o.value === value)?.label || value

  return (
    <div className="relative" ref={ref}>
      <button onMouseDown={preventBlur} onClick={() => setOpen(!open)} className="text-xs border border-divider rounded-btn-sm px-2 py-1.5 bg-white hover:bg-gray-50 focus:outline-none focus:border-primary flex items-center gap-1" style={width ? { width: typeof width === 'number' ? width : width } : undefined}>
        <span className="truncate flex-1 text-left">{label}</span>
        <ChevronDown size={12} className="shrink-0 text-weak" />
      </button>
      {open && (
        <div id="format-dropdown-panel" ref={listRef} className="fixed bg-white shadow-2xl rounded-btn-lg border border-divider py-1 animate-fade-in overflow-y-auto" style={{ top: panelPos.top, left: panelPos.left, width: width && typeof width === 'number' ? width : 140, maxHeight: 240, zIndex: 99999 }} onMouseDown={preventBlur}>
          {options.map(opt => (
            <button key={opt.value} data-value={opt.value} onMouseDown={preventBlur} onClick={() => { onChange(opt.value); setOpen(false) }} className={`w-full text-left text-xs px-3 py-1.5 hover:bg-blue-50 transition-colors ${value === opt.value ? 'bg-blue-50 text-primary font-medium' : 'text-body'}`}>
              <span style={{ fontFamily: opt.value }}>{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const FormatToolbar: React.FC<FormatToolbarProps> = ({ editorRef, restoreSelection }) => {
  const selectedCell = useUIStore(s => s.selectedCell)
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const [charFormats, setCharFormats] = useState<CharFormats>({ ...DEFAULT_CHAR_FORMATS })
  const formatBrush = useFormatBrush()
  const formatBrushRef = useRef(formatBrush)
  formatBrushRef.current = formatBrush
  const applyCharFormatRef = useRef<((patch: Partial<CharFormats>) => void) | null>(null)
  const charFormatsRef = useRef(charFormats)
  charFormatsRef.current = charFormats
  const brushClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (selectedCell) {
      const currentSheet = useTableStore.getState().getActiveSheet()
      if (currentSheet) {
        const data = currentSheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
        const segs = data.segments
        if (segs.length > 0) {
          const sel = window.getSelection()
          if (sel && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
            setCharFormats({
              fontFamily: document.queryCommandValue('fontName')?.replace(/['"]/g, '') || segs[segs.length - 1].formats.fontFamily || DEFAULT_CHAR_FORMATS.fontFamily,
              fontSize: segs.reduce((acc, s) => s.formats.fontSize || acc, DEFAULT_CHAR_FORMATS.fontSize!),
              color: document.queryCommandValue('foreColor') || segs.reduce((acc, s) => s.formats.color || acc, DEFAULT_CHAR_FORMATS.color!),
              bold: document.queryCommandState('bold'),
              italic: document.queryCommandState('italic'),
              underline: document.queryCommandState('underline'),
              strikethrough: document.queryCommandState('strikeThrough'),
            })
          } else {
            const lastSeg = segs[segs.length - 1]
            setCharFormats(lastSeg ? { ...lastSeg.formats } : { ...DEFAULT_CHAR_FORMATS })
          }
        } else {
          setCharFormats({ ...DEFAULT_CHAR_FORMATS })
        }
      }
    }
  }, [selectedCell])

  useEffect(() => {
    const rgbToHex = (rgb: string): string => {
      if (rgb.startsWith('#')) return rgb.toLowerCase()
      const match = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      if (match) {
        return '#' + [match[1], match[2], match[3]].map(x => parseInt(x).toString(16).padStart(2, '0')).join('')
      }
      return rgb
    }
    const updateFormats = () => {
      const sel = window.getSelection()
      if (!sel || !editorRef.current?.contains(sel.anchorNode)) return

      if (!sel.isCollapsed) {
        const sc = useUIStore.getState().selectedCell
        const sh = useTableStore.getState().getActiveSheet()
        let fontSizeFromData = DEFAULT_CHAR_FORMATS.fontSize
        if (sc && sh) {
          const data = sh.cells[cellKey(sc.rowId, sc.colId)]
          if (data && data.segments.length > 0) {
            const range = sel.getRangeAt(0)
            const startNode = range.startContainer
            const parentSpan = startNode.parentElement?.closest('span[style*="font-size"]')
            if (parentSpan) {
              const fs = (parentSpan as HTMLElement).style.fontSize
              if (fs) fontSizeFromData = parseInt(fs)
            } else {
              fontSizeFromData = data.segments.reduce((acc, s) => s.formats.fontSize || acc, DEFAULT_CHAR_FORMATS.fontSize!)
            }
          }
        }
        setCharFormats(prev => ({
          ...prev,
          fontFamily: document.queryCommandValue('fontName')?.replace(/['"]/g, '') || prev.fontFamily,
          fontSize: fontSizeFromData || prev.fontSize,
          color: document.queryCommandValue('foreColor') || prev.color,
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
          strikethrough: document.queryCommandState('strikeThrough'),
        }))
      } else {
        const node = sel.anchorNode
        let spanEl: HTMLElement | null = null
        if (node) {
          let el: HTMLElement | null = node.nodeType === Node.ELEMENT_NODE
            ? node as HTMLElement
            : node.parentElement
          while (el && el !== editorRef.current) {
            if (el.tagName === 'SPAN' && el.style.cssText) {
              spanEl = el
              break
            }
            el = el.parentElement
          }
        }

        if (spanEl) {
          const computed = window.getComputedStyle(spanEl)
          setCharFormats({
            fontFamily: spanEl.style.fontFamily?.replace(/['"]/g, '') || DEFAULT_CHAR_FORMATS.fontFamily,
            fontSize: spanEl.style.fontSize ? parseInt(spanEl.style.fontSize) : DEFAULT_CHAR_FORMATS.fontSize,
            color: spanEl.style.color ? rgbToHex(spanEl.style.color) : DEFAULT_CHAR_FORMATS.color,
            bold: computed.fontWeight === 'bold' || parseInt(computed.fontWeight) >= 700,
            italic: computed.fontStyle === 'italic',
            underline: (computed.textDecorationLine as string)?.includes('underline') || false,
            strikethrough: (computed.textDecorationLine as string)?.includes('line-through') || false,
          })
        } else {
          const sc = useUIStore.getState().selectedCell
          const sh = useTableStore.getState().getActiveSheet()
          if (sc && sh) {
            const data = sh.cells[cellKey(sc.rowId, sc.colId)]
            if (data && data.segments.length > 0) {
              setCharFormats({ ...data.segments[data.segments.length - 1].formats })
            } else {
              setCharFormats({ ...DEFAULT_CHAR_FORMATS })
            }
          }
        }
      }
    }
    document.addEventListener('selectionchange', updateFormats)
    return () => document.removeEventListener('selectionchange', updateFormats)
  }, [editorRef])

  const syncToStore = useCallback(() => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
    const oldSegments = data.segments.map(s => ({ ...s, formats: { ...s.formats } }))
    const newSegments = htmlToSegments(editorRef.current.innerHTML)
    executeCommand(new FormatCharCommand(selectedCell.rowId, selectedCell.colId, oldSegments, newSegments))
  }, [selectedCell, sheet, editorRef, executeCommand])

  const ensureSelection = useCallback(() => {
    if (!editorRef.current) return false
    const editor = editorRef.current
    editor.focus({ preventScroll: true })
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed && editor.contains(sel.anchorNode)) return true
    restoreSelection()
    const sel2 = window.getSelection()
    return !!(sel2 && !sel2.isCollapsed && editor.contains(sel2.anchorNode))
  }, [editorRef, restoreSelection])

  const applyCharFormat = useCallback((patch: Partial<CharFormats>) => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const editor = editorRef.current

    if (!ensureSelection()) {
      setCharFormats(prev => ({ ...prev, ...patch }))
      const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
      const oldSegments = data.segments.map(s => ({ ...s, formats: { ...s.formats } }))
      const newSegments = data.segments.map(s => ({
        ...s,
        formats: { ...s.formats, ...patch },
      }))
      executeCommand(new FormatCharCommand(selectedCell.rowId, selectedCell.colId, oldSegments, newSegments))
      return
    }

    const offsets = saveSelectionOffsets(editor)

    if (patch.bold !== undefined) {
      const current = document.queryCommandState('bold')
      if (current !== patch.bold) document.execCommand('bold', false)
    }
    if (patch.italic !== undefined) {
      const current = document.queryCommandState('italic')
      if (current !== patch.italic) document.execCommand('italic', false)
    }
    if (patch.underline !== undefined) {
      const current = document.queryCommandState('underline')
      if (current !== patch.underline) document.execCommand('underline', false)
    }
    if (patch.strikethrough !== undefined) {
      const current = document.queryCommandState('strikeThrough')
      if (current !== patch.strikethrough) document.execCommand('strikeThrough', false)
    }

    restoreSelectionOffsets(editor, offsets)

    const currentSel = window.getSelection()
    if (currentSel && !currentSel.isCollapsed && editor.contains(currentSel.anchorNode)) {
      const range = currentSel.getRangeAt(0)
      if (patch.fontFamily) applyStyleToRange(range, 'font-family', patch.fontFamily)
      if (patch.fontSize) applyStyleToRange(range, 'font-size', `${patch.fontSize}px`)
      if (patch.color) applyStyleToRange(range, 'color', patch.color)
    }

    restoreSelectionOffsets(editor, offsets)
    syncToStore()

    setCharFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      strikethrough: document.queryCommandState('strikeThrough'),
      color: patch.color || document.queryCommandValue('foreColor') || charFormats.color,
      fontFamily: patch.fontFamily?.replace(/['"]/g, '') || document.queryCommandValue('fontName')?.replace(/['"]/g, '') || charFormats.fontFamily,
      fontSize: patch.fontSize || charFormats.fontSize,
    })
  }, [selectedCell, sheet, editorRef, executeCommand, restoreSelection, syncToStore, ensureSelection])

  applyCharFormatRef.current = applyCharFormat

  const adjustFontSize = useCallback((increase: boolean) => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const editor = editorRef.current
    const delta = increase ? 2 : -2

    if (ensureSelection()) {
      const offsets = saveSelectionOffsets(editor)
      const sel = window.getSelection()
      if (sel && !sel.isCollapsed && editor.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0)
        adjustFontSizeInRange(range, delta)
      }
      restoreSelectionOffsets(editor, offsets)
      syncToStore()
    }

    let newFontSize: number | undefined
    const currentSel = window.getSelection()
    if (currentSel && editor.contains(currentSel.anchorNode)) {
      const node = currentSel.anchorNode
      let el: HTMLElement | null = node?.nodeType === Node.ELEMENT_NODE
        ? node as HTMLElement
        : (node?.parentElement ?? null)
      while (el && el !== editorRef.current) {
        if (el.tagName === 'SPAN' && el.style.fontSize) {
          newFontSize = parseInt(el.style.fontSize)
          break
        }
        el = el.parentElement
      }
    }

    if (newFontSize !== undefined) {
      setCharFormats(prev => ({ ...prev, fontSize: newFontSize }))
    } else {
      setCharFormats(prev => ({
        ...prev,
        fontSize: Math.max(8, Math.min(72, (prev.fontSize || 14) + delta))
      }))
    }
  }, [selectedCell, sheet, editorRef, ensureSelection, syncToStore])

  const handleFormatBrushClick = useCallback(() => {
    if (brushClickTimerRef.current) {
      clearTimeout(brushClickTimerRef.current)
    }
    brushClickTimerRef.current = setTimeout(() => {
      brushClickTimerRef.current = null
      const fb = formatBrushRef.current
      const cf = charFormatsRef.current
      if (fb.isActive) {
        fb.reset()
      } else {
        fb.copyFormat(cf)
      }
    }, 250)
  }, [])

  const handleFormatBrushDoubleClick = useCallback(() => {
    if (brushClickTimerRef.current) {
      clearTimeout(brushClickTimerRef.current)
      brushClickTimerRef.current = null
    }
    const fb = formatBrushRef.current
    const cf = charFormatsRef.current
    if (fb.isActive && fb.isPersistent) {
      fb.reset()
    } else {
      fb.copyFormat(cf)
      fb.togglePersistent()
    }
  }, [])

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    const handleMouseUp = () => {
      const fb = formatBrushRef.current
      if (!fb.isActive) return
      requestAnimationFrame(() => {
        const sel = window.getSelection()
        if (sel && editor.contains(sel.anchorNode)) {
          const formats = fb.applyFormat()
          if (formats && applyCharFormatRef.current) {
            applyCharFormatRef.current(formats)
          }
        }
      })
    }
    editor.addEventListener('mouseup', handleMouseUp)
    return () => editor.removeEventListener('mouseup', handleMouseUp)
  }, [editorRef, selectedCell])

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (formatBrush.isActive) {
      editor.style.cursor = 'copy'
    } else {
      editor.style.cursor = ''
    }
    return () => {
      if (editor) editor.style.cursor = ''
    }
  }, [formatBrush.isActive, editorRef])

  useEffect(() => {
    const handleConsumed = () => {
      formatBrush.reset()
    }
    window.addEventListener('formatbrush-consumed', handleConsumed)
    return () => window.removeEventListener('formatbrush-consumed', handleConsumed)
  }, [formatBrush])

  const applyParagraphFormat = useCallback((patch: Record<string, any>) => {
    if (!selectedCell || !sheet) return
    const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
    executeCommand(new FormatParagraphCommand(selectedCell.rowId, selectedCell.colId, { ...data.paragraphFormats }, patch))
  }, [selectedCell, sheet, executeCommand])

  const applyIndent = useCallback((increase: boolean) => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const editor = editorRef.current

    if (!ensureSelection()) return

    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) return

    const offsets = saveSelectionOffsets(editor)

    const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
    const oldSegments = data.segments.map(s => ({ ...s, formats: { ...s.formats } }))

    const paragraphs: { segments: RichTextSegment[] }[] = []
    let current: RichTextSegment[] = []
    let paraStartChar = 0
    const paraCharRanges: { start: number; end: number }[] = []

    for (const seg of data.segments) {
      const parts = seg.text.split('\n')
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) {
          const paraEndChar = paraStartChar + current.reduce((sum, s) => sum + s.text.length, 0)
          paraCharRanges.push({ start: paraStartChar, end: paraEndChar })
          paraStartChar = paraEndChar
          paragraphs.push({ segments: current })
          current = []
        }
        if (parts[i]) {
          current.push({ text: parts[i], formats: { ...seg.formats } })
        }
      }
    }
    if (current.length > 0) {
      const paraEndChar = paraStartChar + current.reduce((sum, s) => sum + s.text.length, 0)
      paraCharRanges.push({ start: paraStartChar, end: paraEndChar })
      paragraphs.push({ segments: current })
    }

    const selectedParaIndices = new Set<number>()

    if (offsets && paraCharRanges.length > 0) {
      for (let i = 0; i < paraCharRanges.length; i++) {
        const r = paraCharRanges[i]
        if (offsets.start < r.end && offsets.end > r.start) {
          selectedParaIndices.add(i)
        }
      }
      if (selectedParaIndices.size === 0) {
        for (let i = 0; i < paraCharRanges.length; i++) {
          if (offsets.start >= paraCharRanges[i].start && offsets.start <= paraCharRanges[i].end) {
            selectedParaIndices.add(i)
            break
          }
        }
      }
    }

    if (selectedParaIndices.size === 0) {
      selectedParaIndices.add(0)
    }

    for (const idx of selectedParaIndices) {
      if (idx < paragraphs.length) {
        for (const seg of paragraphs[idx].segments) {
          const currentLevel = seg.formats.indentLevel || 0
          seg.formats.indentLevel = increase ? currentLevel + 1 : Math.max(0, currentLevel - 1)
        }
      }
    }

    const newSegments: RichTextSegment[] = []
    for (let p = 0; p < paragraphs.length; p++) {
      if (p > 0) {
        const prevPara = paragraphs[p - 1]
        const prevLastSeg = prevPara.segments[prevPara.segments.length - 1]
        const nlFormats: CharFormats = { ...(prevLastSeg?.formats || DEFAULT_CHAR_FORMATS) }
        delete (nlFormats as any).indentLevel
        newSegments.push({ text: '\n', formats: nlFormats })
      }
      for (const seg of paragraphs[p].segments) {
        newSegments.push({ text: seg.text, formats: { ...seg.formats } })
      }
    }

    executeCommand(new FormatCharCommand(selectedCell.rowId, selectedCell.colId, oldSegments, newSegments))

    const latestSheet = useTableStore.getState().getActiveSheet()
    if (latestSheet && editorRef.current) {
      const latestData = latestSheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
      editorRef.current.innerHTML = segmentsToHtml(latestData.segments)
      restoreSelectionOffsets(editorRef.current, offsets)
    }
  }, [selectedCell, sheet, editorRef, ensureSelection, executeCommand])

  const applyListFormat = useCallback((listType: 'bullet' | 'numbered') => {
    if (!selectedCell || !sheet || !editorRef.current) return
    const editor = editorRef.current
    const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
    const currentListType = data.paragraphFormats.listType

    if (currentListType === listType) {
      removeListMarkers(editor)
      executeCommand(new FormatParagraphCommand(selectedCell.rowId, selectedCell.colId, { ...data.paragraphFormats }, { listType: 'none' }))
      syncToStore()
      return
    }

    if (currentListType !== 'none') {
      removeListMarkers(editor)
    }

    if (!ensureSelection()) {
      executeCommand(new FormatParagraphCommand(selectedCell.rowId, selectedCell.colId, { ...data.paragraphFormats }, { listType }))
      syncToStore()
      return
    }

    const sel = window.getSelection()
    if (sel && !sel.isCollapsed && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0)
      insertListMarkers(range, listType)
    }

    executeCommand(new FormatParagraphCommand(selectedCell.rowId, selectedCell.colId, { ...data.paragraphFormats }, { listType }))
    syncToStore()
  }, [selectedCell, sheet, editorRef, executeCommand, syncToStore, ensureSelection])

  if (!selectedCell || !sheet) return null

  const data = sheet.cells[cellKey(selectedCell.rowId, selectedCell.colId)] || createDefaultCellData()
  const pf = data.paragraphFormats

  const FormatBtn = ({ id, active, onClick, icon, label }: { id?: string; active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) => (
    <Tooltip text={label}>
      <button id={id} onMouseDown={preventBlur} onClick={onClick} className={`p-2 rounded-btn-sm transition-colors btn-press ${active ? 'bg-blue-100 text-primary' : 'text-aux hover:bg-gray-100 hover:text-body'}`}>
        {icon}
      </button>
    </Tooltip>
  )

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <Dropdown value={charFormats.fontFamily || '宋体'} options={FONT_OPTIONS} onChange={v => applyCharFormat({ fontFamily: v })} width={120} />
        <Dropdown value={String(charFormats.fontSize || 14)} options={FONT_SIZE_OPTIONS.map(s => ({ label: `${s}px`, value: String(s) }))} onChange={v => applyCharFormat({ fontSize: Number(v) })} width={72} displayValue={`${charFormats.fontSize || 14}px`} />
        <div className="flex flex-col items-center gap-0.5">
          <Tooltip text="增大字号" position="bottom">
            <button onMouseDown={preventBlur} onClick={() => adjustFontSize(true)} className="px-1.5 py-0.5 rounded-btn-sm text-aux hover:bg-gray-100 hover:text-body transition-colors btn-press text-[13px] font-bold leading-tight">
              A<sup>+</sup>
            </button>
          </Tooltip>
          <Tooltip text="减小字号" position="bottom">
            <button onMouseDown={preventBlur} onClick={() => adjustFontSize(false)} className="px-1.5 py-0.5 rounded-btn-sm text-aux hover:bg-gray-100 hover:text-body transition-colors btn-press text-[13px] font-bold leading-tight">
              A<sub>−</sub>
            </button>
          </Tooltip>
        </div>
        <ColorPicker color={charFormats.color || '#334155'} onChange={c => applyCharFormat({ color: c })} />
        <Tooltip text={formatBrush.isActive ? (formatBrush.isPersistent ? '格式刷（连续模式）' : '格式刷（点击应用）') : '格式刷'} subText={formatBrush.isActive ? '按Esc退出' : '双击切换连续模式'} position="bottom">
          <button
            onMouseDown={preventBlur}
            onClick={handleFormatBrushClick}
            onDoubleClick={handleFormatBrushDoubleClick}
            className={`p-2 rounded-btn-sm transition-colors btn-press ${formatBrush.isActive ? 'bg-blue-100 text-primary' : 'text-aux hover:bg-gray-100 hover:text-body'}`}
          >
            <Paintbrush size={16} />
          </button>
        </Tooltip>
        <Tooltip text="插入图片" position="bottom">
          <button
            onMouseDown={preventBlur}
            onClick={() => {
              const input = document.createElement('input')
              input.type = 'file'
              input.accept = 'image/*'
              input.multiple = true
              input.onchange = async () => {
                if (!input.files || input.files.length === 0) return
                const editor = editorRef.current
                if (!editor) return
                const MAX_SIZE = 20 * 1024 * 1024
                for (let i = 0; i < input.files.length; i++) {
                  const file = input.files[i]
                  if (!file.type.startsWith('image/')) {
                    alert(`「${file.name}」不是图片文件`)
                    continue
                  }
                  if (file.size > MAX_SIZE) {
                    alert(`图片「${file.name}」超过 20MB 限制，请压缩后重试`)
                    continue
                  }
                  const base64 = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader()
                    reader.onload = () => resolve(reader.result as string)
                    reader.onerror = reject
                    reader.readAsDataURL(file)
                  })
                  editor.focus()
                  const sel = window.getSelection()
                  if (sel && sel.rangeCount > 0) {
                    const range = sel.getRangeAt(0)
                    range.deleteContents()
                    const img = document.createElement('img')
                    img.src = base64
                    img.setAttribute('data-cell-image', 'true')
                    img.style.maxWidth = '100%'
                    img.style.height = 'auto'
                    range.insertNode(img)
                    range.setStartAfter(img)
                    range.collapse(true)
                    sel.removeAllRanges()
                    sel.addRange(range)
                  }
                }
                syncToStore()
              }
              input.click()
            }}
            className="p-2 rounded-btn-sm text-aux hover:bg-gray-100 hover:text-body transition-colors btn-press"
          >
            <ImageIcon size={16} />
          </button>
        </Tooltip>
        <div className="ml-4">
          <SyncButton />
        </div>
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        <FormatBtn id="format-bold" active={charFormats.bold || false} onClick={() => applyCharFormat({ bold: !charFormats.bold })} icon={<Bold size={16} />} label="加粗" />
        <FormatBtn id="format-italic" active={charFormats.italic || false} onClick={() => applyCharFormat({ italic: !charFormats.italic })} icon={<Italic size={16} />} label="倾斜" />
        <FormatBtn id="format-underline" active={charFormats.underline || false} onClick={() => applyCharFormat({ underline: !charFormats.underline })} icon={<Underline size={16} />} label="下划线" />
        <FormatBtn active={charFormats.strikethrough || false} onClick={() => applyCharFormat({ strikethrough: !charFormats.strikethrough })} icon={<Strikethrough size={16} />} label="删除线" />
      </div>
      <div className="w-full h-px bg-divider" />
      <div className="flex items-center gap-1 flex-wrap">
        <FormatBtn active={pf.textAlign === 'left'} onClick={() => applyParagraphFormat({ textAlign: 'left' })} icon={<AlignLeft size={16} />} label="左对齐" />
        <FormatBtn active={pf.textAlign === 'center'} onClick={() => applyParagraphFormat({ textAlign: 'center' })} icon={<AlignCenter size={16} />} label="水平居中" />
        <FormatBtn active={pf.textAlign === 'right'} onClick={() => applyParagraphFormat({ textAlign: 'right' })} icon={<AlignRight size={16} />} label="右对齐" />
        <FormatBtn active={pf.textAlign === 'justify'} onClick={() => applyParagraphFormat({ textAlign: 'justify' })} icon={<AlignJustify size={16} />} label="两端对齐" />
        <FormatBtn active={pf.textAlign === 'distribute'} onClick={() => applyParagraphFormat({ textAlign: 'distribute' })} icon={<Type size={16} />} label="分散对齐" />
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        <FormatBtn active={pf.verticalAlign === 'top'} onClick={() => applyParagraphFormat({ verticalAlign: 'top' })} icon={<ArrowUp size={16} />} label="顶端对齐" />
        <FormatBtn active={pf.verticalAlign === 'middle'} onClick={() => applyParagraphFormat({ verticalAlign: 'middle' })} icon={<Minus size={16} />} label="垂直居中" />
        <FormatBtn active={pf.verticalAlign === 'bottom'} onClick={() => applyParagraphFormat({ verticalAlign: 'bottom' })} icon={<ArrowDown size={16} />} label="底端对齐" />
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        <FormatBtn active={false} onClick={() => applyIndent(false)} icon={<IndentDecrease size={16} />} label="减少缩进" />
        <FormatBtn active={false} onClick={() => applyIndent(true)} icon={<IndentIncrease size={16} />} label="增大缩进" />
        <FormatBtn active={pf.listType === 'bullet'} onClick={() => applyListFormat('bullet')} icon={<List size={16} />} label="项目符号" />
        <FormatBtn active={pf.listType === 'numbered'} onClick={() => applyListFormat('numbered')} icon={<ListOrdered size={16} />} label="编号" />
      </div>
    </div>
  )
}

const CUSTOM_COLOR_KEY = 'custom_font_color'

function getStoredCustomColor(): string {
  try { return localStorage.getItem(CUSTOM_COLOR_KEY) || '#FF6B6B' } catch { return '#FF6B6B' }
}

function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 200
}

const ColorPicker: React.FC<{ color: string; onChange: (c: string) => void }> = ({ color, onChange }) => {
  const [open, setOpen] = useState(false)
  const [customColor, setCustomColor] = useState(getStoredCustomColor)
  const ref = useRef<HTMLDivElement>(null)
  const [panelPos, setPanelPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })

  useEffect(() => {
    if (open && ref.current) {
      const btnRect = ref.current.getBoundingClientRect()
      const panelWidth = 220
      const panelEl = document.getElementById('color-picker-panel')
      const actualHeight = panelEl ? panelEl.offsetHeight : 280
      let top = btnRect.top - actualHeight - 4
      let left = btnRect.right - panelWidth
      if (top < 8) top = btnRect.bottom + 4
      if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8
      if (left < 8) left = 8
      setPanelPos({ top, left })
    }
  }, [open])
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (open && ref.current && !ref.current.contains(e.target as Node)) {
        const panel = document.getElementById('color-picker-panel')
        if (panel && panel.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const handleColorSelect = (c: string) => {
    onChange(c)
    setOpen(false)
  }

  const handleCustomConfirm = () => {
    try { localStorage.setItem(CUSTOM_COLOR_KEY, customColor) } catch {}
    onChange(customColor)
    setOpen(false)
  }

  const allColors = [...PRESET_COLORS, customColor]

  return (
    <div className="relative" ref={ref}>
      <Tooltip text="字体颜色" position="bottom">
        <button onMouseDown={preventBlur} onClick={() => setOpen(!open)} className="p-2 rounded-btn-sm text-aux hover:bg-gray-100 hover:text-body transition-colors btn-press">
          <Palette size={16} style={{ color }} />
        </button>
      </Tooltip>
      {open && (
        <div id="color-picker-panel" className="fixed bg-white shadow-2xl rounded-xl border border-gray-200 p-3 animate-fade-in" style={{ top: panelPos.top, left: panelPos.left, width: 220, zIndex: 99999 }} onMouseDown={preventBlur}>
          <div className="grid grid-cols-5 gap-1.5">
            {allColors.map((c, i) => {
              const isLast = i === allColors.length - 1
              const name = isLast ? '自定义' : (PRESET_COLOR_NAMES[c] || '')
              const light = isLightColor(c)
              const isActive = color.toLowerCase() === c.toLowerCase()
              return (
                <Tooltip key={i} text={name} position="bottom">
                  <button
                    onMouseDown={preventBlur}
                    onClick={() => handleColorSelect(c)}
                    className="w-9 h-9 transition-all duration-150 hover:scale-110 hover:shadow-md"
                    style={{
                      backgroundColor: c,
                      borderRadius: 5,
                      border: isActive ? '2px solid #3B82F6' : light ? '1px solid #D1D5DB' : '1px solid transparent',
                      boxShadow: isActive ? '0 0 0 2px rgba(59,130,246,0.3)' : undefined,
                    }}
                  />
                </Tooltip>
              )
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  type="color"
                  value={customColor}
                  onChange={e => setCustomColor(e.target.value)}
                  onMouseDown={preventBlur}
                  className="w-8 h-8 rounded cursor-pointer border border-gray-200 p-0"
                  style={{ WebkitAppearance: 'none', appearance: 'none' }}
                />
              </div>
              <span className="text-xs text-gray-400 flex-1">自定义颜色</span>
              <button
                onMouseDown={preventBlur}
                onClick={handleCustomConfirm}
                className="text-xs text-blue-500 hover:text-blue-600 font-medium transition-colors"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export const SidebarBgPicker: React.FC<{ currentBg: string; onChange: (c: string) => void }> = ({ currentBg, onChange }) => {
  const [open, setOpen] = useState(false)
  const [customColor, setCustomColor] = useState(currentBg)
  const ref = useRef<HTMLDivElement>(null)
  const [panelPos, setPanelPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })

  useEffect(() => { setCustomColor(currentBg) }, [currentBg])
  useEffect(() => {
    if (open && ref.current) {
      const btnRect = ref.current.getBoundingClientRect()
      let top = btnRect.bottom + 4, left = btnRect.right - 200
      if (left < 8) left = 8
      if (top + 260 > window.innerHeight - 8) top = btnRect.top - 264
      if (top < 8) top = 8
      setPanelPos({ top, left })
    }
  }, [open])
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (open && ref.current && !ref.current.contains(e.target as Node)) {
        const panel = document.getElementById('sidebar-bg-picker-panel')
        if (panel && panel.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <Tooltip text="侧边栏背景色">
        <button onClick={() => setOpen(!open)} className="p-1.5 rounded-btn-sm text-aux hover:bg-gray-100 hover:text-body transition-colors" style={{ borderBottom: `2px solid ${currentBg}` }}>
          <ShirtIcon size={14} />
        </button>
      </Tooltip>
      {open && (
        <div id="sidebar-bg-picker-panel" className="fixed bg-white shadow-2xl rounded-btn-lg border border-divider p-3 animate-fade-in" style={{ top: panelPos.top, left: panelPos.left, width: 200, zIndex: 99999 }}>
          <div className="text-xs text-aux mb-2">选择侧边栏背景色</div>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {SIDEBAR_BG_COLORS.map(c => (
              <button key={c} onClick={() => { onChange(c); setOpen(false) }} className={`w-9 h-9 rounded-btn-sm border-2 transition-transform ${currentBg === c ? 'border-primary scale-110' : 'border-divider hover:border-gray-400'}`} style={{ backgroundColor: c }} />
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-divider">
            <input type="color" value={customColor} onChange={e => setCustomColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0" />
            <button onClick={() => { onChange(customColor); setOpen(false) }} className="text-xs text-primary hover:underline">确认自定义</button>
          </div>
        </div>
      )}
    </div>
  )
}
