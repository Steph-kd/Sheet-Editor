import { DocumentData } from '@/types/table'
import { saveToLocal, loadFromLocal } from './localStorage'
import { saveToCloud, loadFromCloud, isCloudAvailable } from './supabase'
import { startAutoBackup, stopAutoBackup } from './db'

let syncTimer: ReturnType<typeof setTimeout> | null = null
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

export function syncToCloud(docId: string, data: DocumentData): void {
  if (!isCloudAvailable()) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(async () => {
    try {
      await saveToCloud(docId, data)
    } catch (e) {
      console.warn('云端同步保存失败:', e)
    }
  }, 1000)
}

export async function loadData(docId: string): Promise<DocumentData | null> {
  const localData = await loadFromLocal(docId)
  if (localData) {
    const cloudData = await loadFromCloud(docId)
    if (cloudData && cloudData.updatedAt > localData.updatedAt) {
      await saveToLocal(docId, cloudData)
      return cloudData
    }
    syncToCloud(docId, localData)
    return localData
  }
  const cloudData = await loadFromCloud(docId)
  if (cloudData) {
    await saveToLocal(docId, cloudData)
    return cloudData
  }
  return null
}

export function syncAll(docId: string, data: DocumentData): void {
  syncToLocal(docId, data)
  syncToCloud(docId, data)
}

export function startDocAutoBackup(docId: string): void {
  startAutoBackup(docId)
}

export function stopDocAutoBackup(docId: string): void {
  stopAutoBackup(docId)
}
