import Dexie, { type Table } from 'dexie'
import { DocumentData } from '@/types/table'

export interface TableFile {
  id: string
  userId?: string | null
  title: string
  content: string
  createTime: number
  updateTime: number
  lastSyncTime: number
  isDeleted: boolean
}

export interface HistoryBackup {
  backupId: string
  tableId: string
  snapshotContent: string
  backupTime: number
  backupReason: 'auto' | 'manual' | 'rollback_pre'
}

const DB_NAME = 'TableEditorLocalDB'

class TableDatabase extends Dexie {
  docFiles!: Table<TableFile, string>
  historyBackups!: Table<HistoryBackup, string>

  constructor() {
    super(DB_NAME)
    this.version(1).stores({
      docFiles: 'id, userId, updateTime, isDeleted',
      historyBackups: 'backupId, tableId, backupTime',
    })
  }
}

let db = new TableDatabase()

export async function saveToDB(docId: string, data: DocumentData): Promise<void> {
  try {
    const title = data.sheets.find(s => s.id === data.activeSheetId)?.name || '未命名表格'
    await db.docFiles.put({
      id: docId,
      userId: null,
      title,
      content: JSON.stringify(data),
      createTime: data.createdAt,
      updateTime: data.updatedAt,
      lastSyncTime: 0,
      isDeleted: false,
    })
  } catch (e) {
    console.warn('IndexedDB保存失败:', e)
  }
}

export async function loadFromDB(docId: string): Promise<DocumentData | null> {
  try {
    const record = await db.docFiles.get(docId)
    if (!record || record.isDeleted) return null
    return JSON.parse(record.content) as DocumentData
  } catch (e) {
    console.warn('IndexedDB读取失败:', e)
    return null
  }
}

export async function getLatestDocFromDB(): Promise<{ docId: string; data: DocumentData } | null> {
  try {
    const record = await db.docFiles
      .where('isDeleted')
      .equals(0)
      .reverse()
      .sortBy('updateTime')
    if (record.length === 0) {
      const allRecords = await db.docFiles.toArray()
      const active = allRecords.filter(r => !r.isDeleted).sort((a, b) => b.updateTime - a.updateTime)
      if (active.length === 0) return null
      const latest = active[0]
      return { docId: latest.id, data: JSON.parse(latest.content) as DocumentData }
    }
    const latest = record[0]
    return { docId: latest.id, data: JSON.parse(latest.content) as DocumentData }
  } catch (e) {
    console.warn('IndexedDB查询最新文档失败:', e)
    try {
      const allRecords = await db.docFiles.toArray()
      const active = allRecords.filter(r => !r.isDeleted).sort((a, b) => b.updateTime - a.updateTime)
      if (active.length === 0) return null
      const latest = active[0]
      return { docId: latest.id, data: JSON.parse(latest.content) as DocumentData }
    } catch (e2) {
      console.warn('IndexedDB全量查询也失败:', e2)
      return null
    }
  }
}

export async function removeFromDB(docId: string): Promise<void> {
  try {
    await db.docFiles.delete(docId)
  } catch (e) {
    console.warn('IndexedDB删除失败:', e)
  }
}

const MIGRATION_KEY = 'is_migrated_to_db'

async function migrateFromLocalStorage(): Promise<void> {
  try {
    const alreadyMigrated = localStorage.getItem(MIGRATION_KEY)
    if (alreadyMigrated) return

    const existingCount = await db.docFiles.count()
    if (existingCount > 0) {
      localStorage.setItem(MIGRATION_KEY, 'true')
      return
    }

    const keysToMigrate: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('doc_') && key !== MIGRATION_KEY) {
        keysToMigrate.push(key)
      }
    }

    for (const key of keysToMigrate) {
      try {
        const raw = localStorage.getItem(key)
        if (!raw) continue
        const data = JSON.parse(raw) as DocumentData
        const docId = key.replace('doc_', '')
        await saveToDB(docId, data)
      } catch (e) {
        console.warn(`迁移文档 ${key} 失败:`, e)
      }
    }

    localStorage.setItem(MIGRATION_KEY, 'true')
  } catch (e) {
    console.warn('数据迁移异常:', e)
  }
}

export async function initDatabase(): Promise<void> {
  try {
    await db.open()
  } catch (e) {
    console.warn('数据库打开失败，删除旧数据库重建:', e)
    try {
      await Dexie.delete(DB_NAME)
    } catch (_) { /* 忽略删除失败 */
    }
    localStorage.removeItem(MIGRATION_KEY)
    db = new TableDatabase()
    await db.open()
  }
  await migrateFromLocalStorage()
}

const MAX_AUTO_BACKUPS = 20
const AUTO_BACKUP_INTERVAL = 10 * 60 * 1000

let autoBackupTimers: Record<string, ReturnType<typeof setTimeout>> = {}

export function startAutoBackup(docId: string): void {
  stopAutoBackup(docId)
  autoBackupTimers[docId] = setTimeout(async () => {
    const record = await db.docFiles.get(docId)
    if (!record || record.isDeleted) return
    await createBackup(docId, record.content, 'auto')
    const count = await db.historyBackups
      .where('tableId')
      .equals(docId)
      .count()
    if (count > MAX_AUTO_BACKUPS) {
      const oldest = await db.historyBackups
        .where('tableId')
        .equals(docId)
        .sortBy('backupTime')
      const toDelete = oldest.slice(0, count - MAX_AUTO_BACKUPS)
      for (const b of toDelete) {
        await db.historyBackups.delete(b.backupId)
      }
    }
    startAutoBackup(docId)
  }, AUTO_BACKUP_INTERVAL)
}

export function stopAutoBackup(docId: string): void {
  if (autoBackupTimers[docId]) {
    clearTimeout(autoBackupTimers[docId])
    delete autoBackupTimers[docId]
  }
}

export function stopAllAutoBackups(): void {
  for (const docId of Object.keys(autoBackupTimers)) {
    clearTimeout(autoBackupTimers[docId])
  }
  autoBackupTimers = {}
}

async function createBackup(tableId: string, snapshotContent: string, reason: 'auto' | 'manual' | 'rollback_pre'): Promise<string> {
  const backupId = `bk_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`
  await db.historyBackups.put({
    backupId,
    tableId,
    snapshotContent,
    backupTime: Date.now(),
    backupReason: reason,
  })
  return backupId
}

export async function createManualBackup(tableId: string): Promise<string | null> {
  try {
    const record = await db.docFiles.get(tableId)
    if (!record || record.isDeleted) return null
    return await createBackup(tableId, record.content, 'manual')
  } catch (e) {
    console.warn('手动备份失败:', e)
    return null
  }
}

export async function rollbackToBackup(backupId: string): Promise<boolean> {
  try {
    const backup = await db.historyBackups.get(backupId)
    if (!backup) return false

    const currentRecord = await db.docFiles.get(backup.tableId)
    if (currentRecord && !currentRecord.isDeleted) {
      await createBackup(backup.tableId, currentRecord.content, 'rollback_pre')
      const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000
      const oldRollbacks = await db.historyBackups
        .where('tableId')
        .equals(backup.tableId)
        .filter(b => b.backupReason === 'rollback_pre' && b.backupTime < threeDaysAgo)
        .toArray()
      for (const b of oldRollbacks) {
        await db.historyBackups.delete(b.backupId)
      }
    }

    const restoredData = JSON.parse(backup.snapshotContent) as DocumentData
    restoredData.updatedAt = Date.now()
    await saveToDB(backup.tableId, restoredData)
    return true
  } catch (e) {
    console.warn('回滚失败:', e)
    return false
  }
}

export async function getTableBackups(tableId: string, limit: number = 20): Promise<HistoryBackup[]> {
  try {
    return await db.historyBackups
      .where('tableId')
      .equals(tableId)
      .reverse()
      .sortBy('backupTime')
      .then(arr => arr.slice(0, limit))
  } catch (e) {
    console.warn('查询备份失败:', e)
    return []
  }
}
