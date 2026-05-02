import React from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useResize } from '@/hooks/useResize'

export const RowNumber: React.FC<{ rowId: string; rowIndex: number; height: number; isLast: boolean }> = ({ rowId, rowIndex, height, isLast }) => {
  const sheet = useTableStore(s => s.getActiveSheet())
  const { onMouseDown } = useResize()

  return (
    <div
      className="sticky left-0 z-10 bg-gray-50 border-r border-b border-divider flex items-center justify-center text-xs text-weak select-none"
      style={{ width: 48, minWidth: 48, height }}
    >
      {rowIndex + 1}
      {!isLast && (
        <div
          className="resize-handle-row"
          onMouseDown={e => onMouseDown('row', rowId, e)}
          onTouchStart={e => onMouseDown('row', rowId, e)}
        />
      )}
    </div>
  )
}
