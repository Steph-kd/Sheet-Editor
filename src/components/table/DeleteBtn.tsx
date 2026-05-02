import React from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { DeleteRowCommand, DeleteColumnCommand } from '@/commands'
import { Trash2 } from 'lucide-react'

export const DeleteRowBtn: React.FC<{ rowId: string }> = ({ rowId }) => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const showConfirmDialog = useUIStore(s => s.showConfirmDialog)

  if (!sheet || sheet.rowIds.length <= 1) return null

  const handleClick = () => {
    showConfirmDialog({
      title: '删除行',
      message: '是否确定删除选中的行？此操作可通过撤销功能恢复',
      onConfirm: () => {
        executeCommand(new DeleteRowCommand(rowId))
        useUIStore.getState().hideConfirmDialog()
      },
      onCancel: () => useUIStore.getState().hideConfirmDialog(),
    })
  }

  return (
    <button
      onClick={handleClick}
      className="p-1 text-weak hover:text-red-500 hover:bg-red-50 rounded transition-colors btn-press"
      title="删除行"
    >
      <Trash2 size={12} />
    </button>
  )
}

export const DeleteColBtn: React.FC<{ colId: string }> = ({ colId }) => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)
  const showConfirmDialog = useUIStore(s => s.showConfirmDialog)

  if (!sheet || sheet.colIds.length <= 1) return null

  const handleClick = () => {
    showConfirmDialog({
      title: '删除列',
      message: '是否确定删除选中的列？此操作可通过撤销功能恢复',
      onConfirm: () => {
        executeCommand(new DeleteColumnCommand(colId))
        useUIStore.getState().hideConfirmDialog()
      },
      onCancel: () => useUIStore.getState().hideConfirmDialog(),
    })
  }

  return (
    <button
      onClick={handleClick}
      className="p-1 text-weak hover:text-red-500 hover:bg-red-50 rounded transition-colors btn-press"
      title="删除列"
    >
      <Trash2 size={12} />
    </button>
  )
}
