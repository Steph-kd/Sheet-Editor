import React from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { getColLabel } from '@/types/table'
import { useResize } from '@/hooks/useResize'

export const TableHeader: React.FC = () => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const { onMouseDown } = useResize()

  if (!sheet) return null

  return (
    <div className="flex sticky top-0 z-20 bg-white border-b border-divider">
      <div className="sticky left-0 z-30 bg-gray-50 border-r border-divider flex items-center justify-center text-xs text-weak"
        style={{ width: 48, minWidth: 48, height: 32 }}>
      </div>
      {sheet.colIds.map((colId, i) => (
        <div
          key={colId}
          className="relative flex items-center justify-center text-xs text-weak bg-gray-50 border-r border-divider select-none"
          style={{ width: sheet.columnWidths[colId], minWidth: sheet.columnWidths[colId], height: 32 }}
        >
          {getColLabel(i)}
          <div
            className="resize-handle-col"
            onMouseDown={e => onMouseDown('column', colId, e)}
            onTouchStart={e => onMouseDown('column', colId, e)}
          />
        </div>
      ))}
      <div className="flex items-center justify-center text-xs text-weak bg-gray-50" style={{ width: 40, minWidth: 40, height: 32 }}>
      </div>
    </div>
  )
}
