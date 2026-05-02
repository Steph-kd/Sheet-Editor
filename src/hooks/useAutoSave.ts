import { useEffect, useRef } from 'react'
import { useTableStore } from '@/stores/useTableStore'
import { useUIStore } from '@/stores/useUIStore'
import { syncAll, startDocAutoBackup, stopDocAutoBackup } from '@/services/sync'

export function useAutoSave() {
  const document = useTableStore(s => s.document)
  const docId = useTableStore(s => s.docId)
  const showToast = useUIStore(s => s.showToast)
  const prevRef = useRef<number>(0)
  const initialLoad = useRef(true)
  const prevDocIdRef = useRef<string>('')

  useEffect(() => {
    if (docId && docId !== prevDocIdRef.current) {
      if (prevDocIdRef.current) {
        stopDocAutoBackup(prevDocIdRef.current)
      }
      startDocAutoBackup(docId)
      prevDocIdRef.current = docId
    }
    return () => {
      if (prevDocIdRef.current) {
        stopDocAutoBackup(prevDocIdRef.current)
      }
    }
  }, [docId])

  useEffect(() => {
    if (!document || !docId) return
    if (initialLoad.current) {
      initialLoad.current = false
      prevRef.current = Date.now()
      syncAll(docId, document)
      return
    }
    const now = Date.now()
    if (now - prevRef.current < 200) return
    prevRef.current = now
    syncAll(docId, document)
    showToast('已自动保存', 'autosave')
  }, [document, docId])
}
