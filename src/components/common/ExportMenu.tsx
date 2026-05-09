import React, { useState, useRef, useEffect } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { exportToExcel, exportToWord } from '@/services/export'
import { FileDown, FileText } from 'lucide-react'
import { Tooltip } from '@/components/common/Tooltip'

export const ExportMenu: React.FC = () => {
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const btnRef = useRef<HTMLButtonElement>(null)
  const sheet = useTableStore(s => s.getActiveSheet())
  const showToast = useUIStore(s => s.showToast)

  useEffect(() => {
    if (open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      const menuW = 140
      const menuH = 80
      let top = rect.bottom + 4
      let left = rect.right - menuW
      if (left < 8) left = 8
      if (left + menuW > window.innerWidth - 8) left = window.innerWidth - menuW - 8
      if (top + menuH > window.innerHeight - 8) top = rect.top - menuH - 4
      if (top < 8) top = 8
      setMenuPos({ top, left })
    }
  }, [open])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (open && btnRef.current && !btnRef.current.contains(e.target as Node)) {
        const panel = window.document.getElementById('export-menu-panel')
        if (panel && panel.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    if (open) window.document.addEventListener('mousedown', handleClickOutside)
    return () => window.document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const handleExcel = () => {
    if (sheet) {
      exportToExcel(sheet)
      showToast('Excel文件已导出')
    }
    setOpen(false)
  }

  const handleWord = async () => {
    if (sheet) {
      await exportToWord(sheet)
      showToast('Word文件已导出')
    }
    setOpen(false)
  }

  const handlePDF = () => {
    setOpen(false)
    const tableContainer = document.querySelector('.h-full.overflow-auto.relative') as HTMLElement | null
    const tableEl = tableContainer?.querySelector('table') as HTMLElement | null

    if (tableEl) {
      const tableWidth = tableEl.scrollWidth
      const a4UsablePx = 718

      if (tableWidth > a4UsablePx) {
        const appliedZoom = Math.max(0.4, a4UsablePx / tableWidth)
        tableEl.style.zoom = appliedZoom.toString()
      }
    }

    const cleanup = () => {
      if (tableEl) {
        tableEl.style.zoom = ''
      }
      window.removeEventListener('afterprint', cleanup)
    }

    window.addEventListener('afterprint', cleanup)
    setTimeout(() => {
      window.print()
      setTimeout(cleanup, 3000)
    }, 300)
  }

  return (
    <Tooltip text="导出" position="bottom">
      <div>
        <button
          ref={btnRef}
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 px-3 py-2 text-sm text-aux hover:text-body hover:bg-gray-100 rounded-btn-sm transition-colors btn-press"
        >
          <FileDown size={16} />
          <span className="hidden sm:inline">导出</span>
        </button>
        {open && (
          <div
            id="export-menu-panel"
            className="fixed bg-white shadow-2xl rounded-btn-sm border border-divider py-1 animate-fade-in"
            style={{ top: menuPos.top, left: menuPos.left, minWidth: 140, zIndex: 99999 }}
          >
            <button
              onClick={handleExcel}
              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-body hover:bg-gray-50 transition-colors"
            >
              <FileDown size={14} />
              导出Excel
            </button>
            <button
              onClick={handleWord}
              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-body hover:bg-gray-50 transition-colors"
            >
              <FileText size={14} />
              导出Word
            </button>
            <button
              onClick={handlePDF}
              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-body hover:bg-gray-50 transition-colors"
            >
              <FileText size={14} />
              导出PDF
            </button>
          </div>
        )}
      </div>
    </Tooltip>
  )
}
