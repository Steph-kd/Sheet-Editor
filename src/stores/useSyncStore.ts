import { create } from 'zustand'
import {
  syncAllDocuments,
  syncDocument,
  getSyncLock,
  releaseSyncLock,
  getPendingDocIds,
  setConflictCallback,
} from '@/services/syncEngine'
import { useAuthStore } from '@/stores/useAuthStore'
import { isSyncEnabled } from '@/utils/syncSwitch'

interface SyncState {
  isSyncing: boolean
  syncProgress: number
  lastSyncTime: number | null
  error: string | null
  isOnline: boolean
  pendingDocIds: string[]
  conflictDocIds: string[]
  isPrivateMode: boolean

  syncAll: () => Promise<void>
  syncSingle: (docId: string) => Promise<void>
  setOnline: (online: boolean) => void
  setPrivateMode: (isPrivate: boolean) => void
  addConflictDoc: (docId: string) => void
  clearConflicts: () => void
  refreshPendingDocs: () => Promise<void>
  clearError: () => void
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isSyncing: false,
  syncProgress: 0,
  lastSyncTime: null,
  error: null,
  isOnline: navigator.onLine,
  pendingDocIds: [],
  conflictDocIds: [],
  isPrivateMode: false,

  syncAll: async () => {
    console.log('[useSyncStore] syncAll 开始')
    if (!isSyncEnabled()) return
    if (!getSyncLock()) {
      set({ error: '同步正在进行中，请稍后' })
      return
    }
    try {
      set({ isSyncing: true, syncProgress: 0, error: null })

      const userId = useAuthStore.getState().getCurrentUserId()
      if (!userId) {
        set({ isSyncing: false, error: '未登录，无法同步' })
        releaseSyncLock()
        return
      }

      if (!get().isOnline) {
        set({ isSyncing: false, error: '网络离线，无法同步' })
        releaseSyncLock()
        return
      }

      if (get().isPrivateMode) {
        set({ isSyncing: false, error: '隐私模式下无法同步' })
        releaseSyncLock()
        return
      }

      set({ syncProgress: 10 })
      const result = await syncAllDocuments(userId)
      set({ syncProgress: 90 })

      if (result.success) {
        set({
          isSyncing: false,
          syncProgress: 100,
          lastSyncTime: Date.now(),
          error: null,
        })
      } else {
        set({
          isSyncing: false,
          syncProgress: 0,
          error: result.error,
        })
      }

      get().refreshPendingDocs()
    } catch (e) {
      console.warn('[useSyncStore] syncAll 异常:', e)
      set({
        isSyncing: false,
        syncProgress: 0,
        error: e instanceof Error ? e.message : '同步异常',
      })
    } finally {
      releaseSyncLock()
      setTimeout(() => set({ syncProgress: 0 }), 2000)
    }
  },

  syncSingle: async (docId: string) => {
    console.log('[useSyncStore] syncSingle 开始:', docId)
    if (!isSyncEnabled()) return
    if (!getSyncLock()) {
      set({ error: '同步正在进行中，请稍后' })
      return
    }
    try {
      set({ isSyncing: true, error: null })

      const userId = useAuthStore.getState().getCurrentUserId()
      if (!userId) {
        set({ isSyncing: false, error: '未登录，无法同步' })
        releaseSyncLock()
        return
      }

      const result = await syncDocument(docId, userId)

      if (result.success) {
        set({
          isSyncing: false,
          lastSyncTime: Date.now(),
          error: null,
        })
      } else {
        set({
          isSyncing: false,
          error: result.error,
        })
      }

      get().refreshPendingDocs()
    } catch (e) {
      console.warn('[useSyncStore] syncSingle 异常:', e)
      set({
        isSyncing: false,
        error: e instanceof Error ? e.message : '同步异常',
      })
    } finally {
      releaseSyncLock()
    }
  },

  setOnline: (online: boolean) => {
    set({ isOnline: online })
  },

  setPrivateMode: (isPrivate: boolean) => {
    set({ isPrivateMode: isPrivate })
  },

  addConflictDoc: (docId: string) => {
    set(state => ({
      conflictDocIds: state.conflictDocIds.includes(docId)
        ? state.conflictDocIds
        : [...state.conflictDocIds, docId],
    }))
  },

  clearConflicts: () => {
    set({ conflictDocIds: [] })
  },

  refreshPendingDocs: async () => {
    if (!isSyncEnabled()) return
    try {
      const pendingIds = await getPendingDocIds()
      set({ pendingDocIds: pendingIds })
    } catch {
      // 静默处理
    }
  },

  clearError: () => {
    set({ error: null })
  },
}))

setConflictCallback((docId: string) => {
  if (!isSyncEnabled()) return
  useSyncStore.getState().addConflictDoc(docId)
})
