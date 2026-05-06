import { DocumentData } from '@/types/table'
import { saveToLocal, loadFromLocal } from './localStorage'
import { startAutoBackup, stopAutoBackup } from './db'

let localTimer: ReturnType<typeof setTimeout> | null = null

export function syncToLocal(docId: string, data: DocumentData): void {
  if (localTimer) clearTimeout(localTimer)
  localTimer = setTimeout(async () => {
    try {
      await saveToLocal(docId, data)
    } catch (e) {
      console.warn('本地同步保存失败:', e)
    }
  }, 300)
}

export async function loadData(docId: string): Promise<DocumentData | null> {
  const localData = await loadFromLocal(docId)
  return localData
}

export function syncAll(docId: string, data: DocumentData): void {
  syncToLocal(docId, data)
}

export function startDocAutoBackup(docId: string): void {
  startAutoBackup(docId)
}

export function stopDocAutoBackup(docId: string): void {
  stopAutoBackup(docId)
}
