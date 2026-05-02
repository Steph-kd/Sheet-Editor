import { DocumentData } from '@/types/table'
import { saveToDB, loadFromDB, removeFromDB } from './db'

export async function saveToLocal(docId: string, data: DocumentData): Promise<void> {
  await saveToDB(docId, data)
}

export async function loadFromLocal(docId: string): Promise<DocumentData | null> {
  return await loadFromDB(docId)
}

export async function removeFromLocal(docId: string): Promise<void> {
  await removeFromDB(docId)
}
