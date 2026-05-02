import React from 'react'

interface ConfirmDialogProps {
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ title, message, onConfirm, onCancel }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/20" />
      <div
        className="relative bg-white rounded-btn-lg shadow-card p-6 max-w-sm w-full mx-4 animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-lg font-medium text-title mb-2">{title}</h3>
        <p className="text-sm text-body mb-6">{message}</p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-aux hover:text-body rounded-btn-sm hover:bg-gray-100 transition-colors btn-press"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm text-white bg-primary hover:bg-blue-600 rounded-btn-sm transition-colors btn-press"
          >
            确认删除
          </button>
        </div>
      </div>
    </div>
  )
}
