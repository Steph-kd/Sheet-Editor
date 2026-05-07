import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { cellKey, getCellText } from '@/types/table'
import { X, ChevronUp, ChevronDown } from 'lucide-react'

interface SearchMatch {
  rowId: string
  colId: string
  cellKey: string
}

interface SearchBarProps {
  visible: boolean
  onClose: () => void
}

export const SearchBar: React.FC<SearchBarProps> = ({ visible, onClose }) => {
  const [keyword, setKeyword] = useState('')
  const [matches, setMatches] = useState<SearchMatch[]>([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [debounceTimer, setDebounceTimer] = useState<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const sheet = useTableStore(s => s.getActiveSheet())

  const performSearch = useCallback((text: string) => {
    if (!sheet || !text.trim()) {
      setMatches([])
      setCurrentIndex(-1)
      clearHighlights()
      return
    }

    const lowerKeyword = text.toLowerCase()
    const results: SearchMatch[] = []

    for (const rowId of sheet.rowIds) {
      for (const colId of sheet.colIds) {
        const cell = sheet.cells[cellKey(rowId, colId)]
        if (!cell) continue
        const cellText = getCellText(cell).replace(/\u200B/g, '')
        if (cellText.toLowerCase().includes(lowerKeyword)) {
          results.push({ rowId, colId, cellKey: cellKey(rowId, colId) })
        }
      }
    }

    setMatches(results)
    setCurrentIndex(results.length > 0 ? 0 : -1)
    applyHighlights(results, 0)
  }, [sheet])

  const clearHighlights = useCallback(() => {
    document.querySelectorAll('.cell-search-highlight').forEach(el => {
      el.classList.remove('cell-search-highlight')
    })
  }, [])

  const applyHighlights = useCallback((results: SearchMatch[], activeIndex: number) => {
    clearHighlights()
    results.forEach((match, idx) => {
      const cellEl = document.querySelector(`[data-cell-key="${match.cellKey}"]`)
      if (cellEl) {
        cellEl.classList.add('cell-search-highlight')
        if (idx === activeIndex) {
          cellEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
        }
      }
    })
  }, [clearHighlights])

  useEffect(() => {
    if (visible && inputRef.current) {
      inputRef.current.focus()
    }
    if (!visible) {
      setKeyword('')
      setMatches([])
      setCurrentIndex(-1)
      clearHighlights()
    }
  }, [visible, clearHighlights])

  useEffect(() => {
    if (debounceTimer) clearTimeout(debounceTimer)
    const timer = setTimeout(() => {
      performSearch(keyword)
    }, 300)
    setDebounceTimer(timer)
    return () => clearTimeout(timer)
  }, [keyword, performSearch])

  useEffect(() => {
    if (matches.length > 0 && currentIndex >= 0) {
      applyHighlights(matches, currentIndex)
    }
  }, [currentIndex, matches, applyHighlights])

  const handlePrev = useCallback(() => {
    if (matches.length === 0) return
    const newIndex = currentIndex <= 0 ? matches.length - 1 : currentIndex - 1
    setCurrentIndex(newIndex)
  }, [matches, currentIndex])

  const handleNext = useCallback(() => {
    if (matches.length === 0) return
    const newIndex = currentIndex >= matches.length - 1 ? 0 : currentIndex + 1
    setCurrentIndex(newIndex)
  }, [matches, currentIndex])

  if (!visible) return null

  const matchText = keyword.trim()
    ? (matches.length > 0 ? `第 ${currentIndex + 1}/${matches.length} 个` : '未找到')
    : ''

  return (
    <div className="search-bar">
      <input
        ref={inputRef}
        value={keyword}
        onChange={e => setKeyword(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (e.shiftKey) handlePrev()
            else handleNext()
          }
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
        placeholder="搜索..."
      />
      <span className="search-match-count">{matchText}</span>
      <button className="search-bar-btn" onClick={handlePrev} title="上一个 (Shift+Enter)">
        <ChevronUp size={16} />
      </button>
      <button className="search-bar-btn" onClick={handleNext} title="下一个 (Enter)">
        <ChevronDown size={16} />
      </button>
      <button className="search-bar-close" onClick={onClose} title="关闭 (Esc)">
        <X size={14} />
      </button>
    </div>
  )
}
