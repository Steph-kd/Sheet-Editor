import React, { useState, useCallback, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Cloud, CloudOff, Loader2, CheckCircle2, AlertTriangle, EyeOff } from 'lucide-react'
import { useSyncStore } from '@/stores/useSyncStore'
import { useAuthStore } from '@/stores/useAuthStore'
import { isSyncEnabled } from '@/utils/syncSwitch'

type SyncButtonState = 'idle' | 'syncing' | 'success' | 'error' | 'disabled'

const SyncButton: React.FC = () => {
  if (!isSyncEnabled()) return null
  const isSyncing = useSyncStore(s => s.isSyncing)
  const error = useSyncStore(s => s.error)
  const isOnline = useSyncStore(s => s.isOnline)
  const isPrivateMode = useSyncStore(s => s.isPrivateMode)
  const syncAll = useSyncStore(s => s.syncAll)
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)

  const [buttonState, setButtonState] = useState<SyncButtonState>(
    isAuthenticated && isOnline && !isPrivateMode ? 'idle' : 'disabled'
  )
  const [tooltipVisible, setTooltipVisible] = useState(false)
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const btnRef = useRef<HTMLButtonElement>(null)
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (isSyncing) {
      setButtonState('syncing')
    } else if (!isAuthenticated || !isOnline || isPrivateMode) {
      setButtonState('disabled')
    } else if (error) {
      setButtonState('error')
    } else if (buttonState === 'syncing') {
      setButtonState('success')
      if (successTimerRef.current) clearTimeout(successTimerRef.current)
      successTimerRef.current = setTimeout(() => {
        setButtonState('idle')
      }, 2000)
    }
  }, [isSyncing, isAuthenticated, isOnline, isPrivateMode, error])

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current)
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (tooltipVisible && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      setTooltipPos({
        top: rect.bottom + 8,
        left: rect.left + rect.width / 2,
      })
    }
  }, [tooltipVisible])

  const getTooltipText = (): string => {
    if (!isAuthenticated) return '请先登录后同步'
    if (!isOnline) return '网络离线，无法同步'
    if (isPrivateMode) return '隐私模式下无法同步'
    if (isSyncing) return '正在同步中...'
    if (buttonState === 'success') return '同步成功'
    if (buttonState === 'error') return error || '同步失败'
    return '同步到云端'
  }

  const handleClick = useCallback(() => {
    if (!isAuthenticated || !isOnline || isPrivateMode || isSyncing) return

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      syncAll()
    }, 300)
  }, [isAuthenticated, isOnline, isPrivateMode, isSyncing, syncAll])

  const isDisabled = !isAuthenticated || !isOnline || isPrivateMode || isSyncing

  const getIcon = () => {
    switch (buttonState) {
      case 'syncing':
        return <Loader2 size={16} className="animate-spin" />
      case 'success':
        return <CheckCircle2 size={16} className="text-green-500" />
      case 'error':
        return <AlertTriangle size={16} className="text-amber-500" />
      case 'disabled':
        if (isPrivateMode) return <EyeOff size={16} />
        if (!isOnline) return <CloudOff size={16} />
        return <Cloud size={16} />
      default:
        return <Cloud size={16} />
    }
  }

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setTooltipVisible(true)}
      onMouseLeave={() => setTooltipVisible(false)}
    >
      <button
        ref={btnRef}
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleClick}
        disabled={isDisabled}
        className={`p-2 rounded-btn-sm transition-colors btn-press ${
          isDisabled
            ? 'text-gray-300 cursor-not-allowed'
            : buttonState === 'success'
              ? 'bg-green-50 text-green-600'
              : buttonState === 'error'
                ? 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                : 'text-aux hover:bg-gray-100 hover:text-body'
        }`}
      >
        {getIcon()}
      </button>
      {tooltipVisible && createPortal(
        <div
          className="fixed px-2 py-1 text-xs text-white bg-gray-800 rounded whitespace-nowrap pointer-events-none"
          style={{
            top: tooltipPos.top,
            left: tooltipPos.left,
            transform: 'translateX(-50%)',
            zIndex: 99999,
          }}
        >
          {getTooltipText()}
        </div>,
        document.body
      )}
    </div>
  )
}

export { SyncButton }
