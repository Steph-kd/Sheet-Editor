import React, { useState, useEffect, useRef } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { Plus, X, Pencil } from 'lucide-react'

const MAX_TAB_CHARS = 13

function truncateTitle(name: string): string {
  if (name.length <= MAX_TAB_CHARS) return name
  return name.substring(0, MAX_TAB_CHARS) + '…'
}

export const SheetTabs: React.FC = () => {
  const document = useTableStore(s => s.document)
  const switchSheet = useTableStore(s => s.switchSheet)
  const addSheet = useTableStore(s => s.addSheet)
  const deleteSheet = useTableStore(s => s.deleteSheet)
  const renameSheet = useTableStore(s => s.renameSheet)
  const showConfirmDialog = useUIStore(s => s.showConfirmDialog)
  const [contextMenu, setContextMenu] = useState<{ sheetId: string; x: number; y: number } | null>(null)
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 })
  const menuRef = useRef<HTMLDivElement>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [hoverTab, setHoverTab] = useState<string | null>(null)

  useEffect(() => {
    if (contextMenu) {
      const menuW = 140, menuH = 80
      let left = contextMenu.x, top = contextMenu.y
      if (left + menuW > window.innerWidth - 8) left = window.innerWidth - menuW - 8
      if (left < 8) left = 8
      if (top + menuH > window.innerHeight - 8) top = contextMenu.y - menuH
      if (top < 8) top = 8
      setMenuPos({ left, top })
    }
  }, [contextMenu])

  if (!document) return null

  const handleContextMenu = (e: React.MouseEvent, sheetId: string) => {
    e.preventDefault()
    setContextMenu({ sheetId, x: e.clientX, y: e.clientY })
  }

  const handleRename = (sheetId: string) => {
    setContextMenu(null)
    const sheet = document.sheets.find(s => s.id === sheetId)
    if (sheet) {
      setRenaming(sheetId)
      setRenameValue(sheet.name)
    }
  }

  const handleDelete = (sheetId: string) => {
    setContextMenu(null)
    if (document.sheets.length <= 1) return
    showConfirmDialog({
      title: '删除表格',
      message: `是否确定删除表格「${document.sheets.find(s => s.id === sheetId)?.name}」？此操作不可恢复。`,
      onConfirm: () => {
        deleteSheet(sheetId)
        useUIStore.getState().hideConfirmDialog()
      },
      onCancel: () => useUIStore.getState().hideConfirmDialog(),
    })
  }

  const finishRename = () => {
    if (renaming && renameValue.trim()) {
      renameSheet(renaming, renameValue.trim())
    }
    setRenaming(null)
  }

  return (
    <div className="flex items-center gap-1 px-4 py-1.5 bg-white mx-2 mb-2 rounded-btn-lg shadow-card overflow-x-auto">
      {document.sheets.map(sheet => {
        const isTruncated = sheet.name.length > MAX_TAB_CHARS
        const displayName = truncateTitle(sheet.name)
        const isActive = sheet.id === document.activeSheetId
        const isHovered = hoverTab === sheet.id
        const showTooltip = isTruncated && isHovered && renaming !== sheet.id

        return (
          <div
            key={sheet.id}
            className={`relative flex items-center gap-1 px-3 py-1.5 rounded-btn-sm text-sm cursor-pointer transition-colors btn-press
              ${isActive ? 'bg-primary text-white' : 'text-aux hover:bg-gray-100'}`}
            style={{ maxWidth: 160 }}
            onClick={() => switchSheet(sheet.id)}
            onContextMenu={e => handleContextMenu(e, sheet.id)}
            onMouseEnter={() => setHoverTab(sheet.id)}
            onMouseLeave={() => setHoverTab(null)}
          >
            {renaming === sheet.id ? (
              <input
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onBlur={finishRename}
                onKeyDown={e => e.key === 'Enter' && finishRename()}
                className="bg-transparent border-b border-white/50 outline-none w-20 text-sm"
                autoFocus
              />
            ) : (
              <span className="truncate">{displayName}</span>
            )}
            {showTooltip && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-gray-800 rounded whitespace-nowrap z-50 pointer-events-none animate-fade-in">
                {sheet.name}
              </div>
            )}
          </div>
        )
      })}
      <button
        onClick={addSheet}
        className="p-1.5 text-weak hover:text-primary hover:bg-blue-50 rounded-btn-sm transition-colors btn-press"
        title="新建表格"
      >
        <Plus size={16} />
      </button>

      {contextMenu && (
        <>
          <div className="fixed inset-0" style={{ zIndex: 99998 }} onClick={() => setContextMenu(null)} />
          <div
            ref={menuRef}
            className="fixed bg-white shadow-2xl rounded-btn-sm border border-divider py-1 min-w-[120px] animate-fade-in"
            style={{ left: menuPos.left, top: menuPos.top, zIndex: 99999 }}
          >
            <button
              onClick={() => handleRename(contextMenu.sheetId)}
              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-body hover:bg-gray-50"
            >
              <Pencil size={14} /> 重命名
            </button>
            {document.sheets.length > 1 && (
              <button
                onClick={() => handleDelete(contextMenu.sheetId)}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-red-50"
              >
                <X size={14} /> 删除
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
