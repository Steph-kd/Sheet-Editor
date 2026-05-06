import { useState, useEffect, useCallback } from 'react'
import { syncPendingDocuments } from '@/services/syncEngine'
import { isSyncEnabled } from '@/utils/syncSwitch'

interface NetworkStatus {
  isOnline: boolean
}

export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine)

  const handleOnline = useCallback(() => {
    console.log('[useNetworkStatus] 网络恢复在线')
    setIsOnline(true)
    syncPendingDocuments().catch((err) => {
      console.warn('[useNetworkStatus] 离线补传失败:', err)
    })
  }, [])

  const handleOffline = useCallback(() => {
    console.log('[useNetworkStatus] 网络离线')
    setIsOnline(false)
  }, [])

  useEffect(() => {
    if (!isSyncEnabled()) return
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [handleOnline, handleOffline])

  return { isOnline }
}
