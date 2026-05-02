import React from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useHistoryStore } from '@/stores/useHistoryStore'
import { useUIStore } from '@/stores/useUIStore'
import { AddRowCommand } from '@/commands'
import { Plus } from 'lucide-react'

export const AddRowButton: React.FC = () => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)

  if (!sheet) return null

  return (
    <button
      onClick={() => executeCommand(new AddRowCommand())}
      className="flex items-center gap-1 px-4 py-2 text-sm text-primary hover:bg-blue-50 rounded-btn-sm transition-colors btn-press"
    >
      <Plus size={16} />
      添加行
    </button>
  )
}
