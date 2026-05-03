import { useEffect } from 'react'
import { generateDocId } from '@/types/table'
import { useTableStore } from '@/stores/useTableStore'
import { loadData } from '@/services/sync'
import { getLatestDocFromDB } from '@/services/db'

export function useDocId() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const urlDocId = params.get('doc')

    if (urlDocId) {
      loadData(urlDocId).then(data => {
        useTableStore.getState().initDocument(urlDocId, data)
      })
    } else {
      getLatestDocFromDB().then(result => {
        if (result) {
          const url = new URL(window.location.href)
          url.searchParams.set('doc', result.docId)
          window.history.replaceState({}, '', url.toString())
          useTableStore.getState().initDocument(result.docId, result.data)
        } else {
          const docId = generateDocId()
          const url = new URL(window.location.href)
          url.searchParams.set('doc', docId)
          window.history.replaceState({}, '', url.toString())
          useTableStore.getState().initDocument(docId, null)
        }
      })
    }
  }, [])
}
