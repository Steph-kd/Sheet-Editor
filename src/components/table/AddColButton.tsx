import React from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { AddColumnCommand } from '@/commands'
import { Plus } from 'lucide-react'

export const AddColButton: React.FC = () => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const executeCommand = useTableStore(s => s.executeCommand)

  if (!sheet) return null

  return (
    <button
      onClick={() => executeCommand(new AddColumnCommand())}
      className="flex items-center justify-center w-8 text-primary hover:bg-blue-50 transition-colors btn-press"
      style={{ minHeight: 32 }}
    >
      <Plus size={16} />
    </button>
  )
}
