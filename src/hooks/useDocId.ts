import { useEffect } from 'react'
import { generateDocId } from '@/types/table'
import { useTableStore } from '@/stores/useTableStore'
import { loadData } from '@/services/sync'

export function useDocId() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    let docId = params.get('doc')

    if (!docId) {
      docId = generateDocId()
      const url = new URL(window.location.href)
      url.searchParams.set('doc', docId)
      window.history.replaceState({}, '', url.toString())
    }

    loadData(docId).then(data => {
      useTableStore.getState().initDocument(docId, data)
    })
  }, [])
}
