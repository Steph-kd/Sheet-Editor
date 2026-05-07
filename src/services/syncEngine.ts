import Dexie, { type Table } from 'dexie'
import { v4 as uuidv4 } from 'uuid'
import {
  type SyncMetadata,
  type DocumentData,
  type Sheet,
  createDefaultSyncMetadata,
  createDefaultCellData,
  cellKey,
  DEFAULT_ROW_HEIGHT,
} from '@/types/table'
import {
  uploadToStorage,
  downloadFromStorage,
  listStorageDocuments,
  deleteFromStorage,
  getServerTimestamp as supabaseGetServerTimestamp,
  checkStorageBucket as supabaseCheckStorageBucket,
  onAuthStateChange,
  type StorageFileInfo,
} from '@/services/supabase'
import { saveToLocal, loadFromLocal, removeFromLocal } from '@/services/localStorage'
import { useUIStore } from '@/stores/useUIStore'
import { isSyncEnabled } from '@/utils/syncSwitch'

interface CloudDocumentPayload {
  docId: string
  userId: string
  data: DocumentData
  syncedAt: string
}

class SyncMetaDatabase extends Dexie {
  syncMeta!: Table<SyncMetadata, string>
  constructor() {
    super('SyncMetaDB')
    this.version(1).stores({
      syncMeta: 'docId, userId, syncStatus',
    })
  }
}

const syncMetaDb = new SyncMetaDatabase()

interface DocMetaRecord {
  id: string
  userId: string | null
  title: string
  content: string
  createTime: number
  updateTime: number
  lastSyncTime: number
  isDeleted: boolean
}

class DocMetaDatabase extends Dexie {
  docFiles!: Table<DocMetaRecord, string>
  constructor() {
    super('TableEditorLocalDB')
    this.version(1).stores({
      docFiles: 'id, userId, updateTime, isDeleted',
      historyBackups: 'backupId, tableId, backupTime',
    })
  }
}

let docMetaDb: DocMetaDatabase | null = null

function getDocMetaDb(): DocMetaDatabase {
  if (!docMetaDb) {
    docMetaDb = new DocMetaDatabase()
  }
  return docMetaDb
}

let lock = false
export const getSyncLock = (): boolean => {
  if (lock) return false
  lock = true
  return true
}
export const releaseSyncLock = (): void => {
  lock = false
}

export async function getSyncMetadata(docId: string): Promise<SyncMetadata> {
  console.log('[getSyncMetadata] 获取文档同步元数据:', docId)
  try {
    const existing = await syncMetaDb.syncMeta.get(docId)
    if (existing) return existing
    const defaultMeta = createDefaultSyncMetadata(docId)
    await syncMetaDb.syncMeta.put(defaultMeta)
    return defaultMeta
  } catch (e) {
    console.warn('[getSyncMetadata] 获取同步元数据失败:', e)
    return createDefaultSyncMetadata(docId)
  }
}

export async function getAllSyncMetadatas(): Promise<SyncMetadata[]> {
  console.log('[getAllSyncMetadatas] 获取所有同步元数据')
  try {
    return await syncMetaDb.syncMeta.toArray()
  } catch (e) {
    console.warn('[getAllSyncMetadatas] 获取所有同步元数据失败:', e)
    return []
  }
}

async function updateSyncMeta(meta: Partial<SyncMetadata> & { docId: string }): Promise<void> {
  try {
    const existing = await getSyncMetadata(meta.docId)
    const updated = { ...existing, ...meta }
    await syncMetaDb.syncMeta.put(updated)
  } catch (e) {
    console.warn('[updateSyncMeta] 更新同步元数据失败:', e)
  }
}

export async function markDocPending(docId: string): Promise<void> {
  console.log('[markDocPending] 标记文档为待同步:', docId)
  await updateSyncMeta({ docId, syncStatus: 'pending' })
}

export async function markDocSynced(docId: string, serverTimestampMs: number): Promise<void> {
  console.log('[markDocSynced] 标记文档为已同步:', docId)
  await updateSyncMeta({ docId, syncStatus: 'synced', lastSyncedAt: serverTimestampMs })
}

export async function markDocDeleted(docId: string): Promise<void> {
  console.log('[markDocDeleted] 标记文档为软删除:', docId)
  await updateSyncMeta({ docId, isDeleted: true, deletedAt: Date.now(), syncStatus: 'pending' })
}

export async function getServerTimestamp(): Promise<number> {
  console.log('[getServerTimestamp] 获取服务器时间戳')
  try {
    const result = await supabaseGetServerTimestamp()
    if (result.success && result.timestamp) {
      return new Date(result.timestamp).getTime()
    }
    return Date.now()
  } catch {
    return Date.now()
  }
}

export async function listUserDocuments(userId: string): Promise<Map<string, StorageFileInfo>> {
  console.log('[listUserDocuments] 获取用户云端文档列表:', userId)
  const result = await listStorageDocuments(userId)
  const map = new Map<string, StorageFileInfo>()
  if (result.success && result.files) {
    for (const file of result.files) {
      const docId = file.name.replace('.json', '')
      map.set(docId, file)
    }
  }
  return map
}

export async function checkStorageBucket(): Promise<{ success: boolean; error: string | null }> {
  console.log('[checkStorageBucket] 校验Storage桶')
  return supabaseCheckStorageBucket()
}

async function getAllLocalDocMetas(): Promise<DocMetaRecord[]> {
  console.log('[getAllLocalDocMetas] 获取所有本地文档元数据')
  try {
    const db = getDocMetaDb()
    return await db.docFiles.toArray()
  } catch (e) {
    console.warn('[getAllLocalDocMetas] 获取本地文档元数据失败:', e)
    return []
  }
}

export async function syncDocument(docId: string, userId: string): Promise<{ success: boolean; error: string | null }> {
  console.log('[syncDocument] 同步单个文档:', docId, 'userId:', userId)
  if (!isSyncEnabled()) return { success: false, error: '同步功能未开启' }
  try {
    if (!userId) {
      return { success: false, error: '用户未登录，无法同步' }
    }

    const localData = await loadFromLocal(docId)
    const syncMeta = await getSyncMetadata(docId)

    if (syncMeta.isDeleted) {
      console.log('[syncDocument] 文档已软删除，执行云端删除同步:', docId)
      const deleteResult = await deleteFromStorage(userId, docId)
      if (deleteResult.success) {
        await markDocSynced(docId, await getServerTimestamp())
        return { success: true, error: null }
      }
      return { success: false, error: deleteResult.error }
    }

    const cloudFiles = await listUserDocuments(userId)
    const cloudFile = cloudFiles.get(docId)
    const serverTime = await getServerTimestamp()

    if (!cloudFile && localData) {
      console.log('[syncDocument] 云端无此文档，本地上传:', docId)
      return uploadDocument(docId, userId)
    }

    if (cloudFile && !localData) {
      console.log('[syncDocument] 本地无此文档，云端下载:', docId)
      return downloadDocument(docId, userId)
    }

    if (!cloudFile && !localData) {
      console.log('[syncDocument] 两端均无此文档，跳过:', docId)
      return { success: true, error: null }
    }

    const cloudUpdatedAt = new Date(cloudFile!.updatedAt).getTime()
    const lastSyncedAt = syncMeta.lastSyncedAt || 0
    const localModified = !syncMeta.lastSyncedAt || localData!.updatedAt > lastSyncedAt
    const cloudModified = cloudUpdatedAt > lastSyncedAt

    if (localModified && cloudModified) {
      console.log('[syncDocument] 两端均有更新，执行合并:', docId)
      const downloadResult = await downloadDocument(docId, userId)
      if (!downloadResult.success || !downloadResult.data) {
        return { success: false, error: downloadResult.error }
      }
      const mergedDoc = mergeDocuments(localData!, downloadResult.data)
      await saveToLocal(docId, mergedDoc)
      const uploadResult = await uploadDocument(docId, userId)
      if (uploadResult.success) {
        await markDocSynced(docId, serverTime)
        reportConflict(docId)
      }
      return uploadResult
    }

    if (localModified && !cloudModified) {
      console.log('[syncDocument] 本地有更新，上传:', docId)
      const result = await uploadDocument(docId, userId)
      if (result.success) {
        await markDocSynced(docId, serverTime)
      }
      return result
    }

    if (!localModified && cloudModified) {
      console.log('[syncDocument] 云端有更新，下载:', docId)
      const result = await downloadDocument(docId, userId)
      if (result.success) {
        await markDocSynced(docId, serverTime)
      }
      return result
    }

    console.log('[syncDocument] 两端均无更新，跳过:', docId)
    return { success: true, error: null }
  } catch (e) {
    console.warn('[syncDocument] 同步文档异常:', e)
    await markDocPending(docId)
    return { success: false, error: e instanceof Error ? e.message : '同步异常' }
  }
}

export async function uploadDocument(docId: string, userId: string): Promise<{ success: boolean; error: string | null }> {
  console.log('[uploadDocument] 上传文档到云端:', docId)
  if (!isSyncEnabled()) return { success: false, error: '同步功能未开启' }
  try {
    if (!userId) {
      return { success: false, error: '用户未登录，无法上传' }
    }

    const localData = await loadFromLocal(docId)
    if (!localData) {
      return { success: false, error: '本地文档不存在' }
    }

    const serverTime = await getServerTimestamp()
    const payload: CloudDocumentPayload = {
      docId,
      userId,
      data: localData,
      syncedAt: new Date(serverTime).toISOString(),
    }

    const content = JSON.stringify(payload)
    const result = await uploadToStorage(userId, docId, content)

    if (result.success) {
      await markDocSynced(docId, serverTime)
      await updateSyncMeta({ docId, userId })
    } else {
      await markDocPending(docId)
    }

    return result
  } catch (e) {
    console.warn('[uploadDocument] 上传文档异常:', e)
    await markDocPending(docId)
    return { success: false, error: e instanceof Error ? e.message : '上传异常' }
  }
}

interface DownloadResult {
  success: boolean
  data: DocumentData | null
  error: string | null
}

export async function downloadDocument(docId: string, userId: string): Promise<DownloadResult> {
  console.log('[downloadDocument] 从云端下载文档:', docId)
  if (!isSyncEnabled()) return { success: false, data: null, error: '同步功能未开启' }
  try {
    if (!userId) {
      return { success: false, data: null, error: '用户未登录，无法下载' }
    }

    const result = await downloadFromStorage(userId, docId)

    if (!result.success || !result.data) {
      return { success: false, data: null, error: result.error }
    }

    let parsed: CloudDocumentPayload
    try {
      parsed = JSON.parse(result.data) as CloudDocumentPayload
    } catch {
      return { success: false, data: null, error: '云端文档JSON格式错误' }
    }

    if (!parsed.data || !parsed.docId || !parsed.userId) {
      return { success: false, data: null, error: '云端文档数据不完整' }
    }

    if (parsed.userId !== userId) {
      return { success: false, data: null, error: '云端文档userId与当前用户不匹配' }
    }

    await saveToLocal(docId, parsed.data)
    await updateSyncMeta({ docId, userId, syncStatus: 'synced' })

    return { success: true, data: parsed.data, error: null }
  } catch (e) {
    console.warn('[downloadDocument] 下载文档异常:', e)
    return { success: false, data: null, error: e instanceof Error ? e.message : '下载异常' }
  }
}

export function mergeDocuments(localDoc: DocumentData, remoteDoc: DocumentData): DocumentData {
  console.log('[mergeDocuments] 合并文档，本地sheets:', localDoc.sheets.length, '云端sheets:', remoteDoc.sheets.length)
  if (!isSyncEnabled()) return localDoc

  const localSheetMap = new Map<string, Sheet>()
  for (const sheet of localDoc.sheets) {
    localSheetMap.set(sheet.id, sheet)
  }

  const remoteSheetMap = new Map<string, Sheet>()
  for (const sheet of remoteDoc.sheets) {
    remoteSheetMap.set(sheet.id, sheet)
  }

  const mergedSheets: Sheet[] = []
  const processedIds = new Set<string>()

  for (const [sheetId, localSheet] of localSheetMap) {
    processedIds.add(sheetId)
    const remoteSheet = remoteSheetMap.get(sheetId)

    if (!remoteSheet) {
      mergedSheets.push({ ...localSheet, name: `${localSheet.name}(本地)` })
    } else {
      const mergedSheet = mergeSheet(localSheet, remoteSheet)
      mergedSheets.push(mergedSheet)
    }
  }

  for (const [sheetId, remoteSheet] of remoteSheetMap) {
    if (!processedIds.has(sheetId)) {
      mergedSheets.push({ ...remoteSheet, name: `${remoteSheet.name}(云端)` })
    }
  }

  const latestTime = Math.max(localDoc.updatedAt, remoteDoc.updatedAt)

  return {
    docId: localDoc.docId,
    sheets: mergedSheets,
    activeSheetId: localDoc.activeSheetId,
    createdAt: Math.min(localDoc.createdAt, remoteDoc.createdAt),
    updatedAt: latestTime,
  }
}

function mergeSheet(localSheet: Sheet, remoteSheet: Sheet): Sheet {
  const localRowSet = new Set(localSheet.rowIds)

  const separatorRowId1 = uuidv4()
  const separatorRowId2 = uuidv4()

  const allColIds = [...new Set([...localSheet.colIds, ...remoteSheet.colIds])]
  const columnWidths: Record<string, number> = { ...remoteSheet.columnWidths }
  for (const colId of allColIds) {
    if (!columnWidths[colId]) {
      columnWidths[colId] = localSheet.columnWidths[colId] || 120
    }
  }

  const cells: Record<string, ReturnType<typeof createDefaultCellData>> = {}

  for (const rowId of localSheet.rowIds) {
    for (const colId of allColIds) {
      const key = cellKey(rowId, colId)
      cells[key] = localSheet.cells[key] || createDefaultCellData()
    }
  }

  for (const colId of allColIds) {
    cells[cellKey(separatorRowId1, colId)] = createDefaultCellData()
    cells[cellKey(separatorRowId2, colId)] = createDefaultCellData()
  }

  const labelColId = allColIds[0] || localSheet.colIds[0]
  if (labelColId) {
    cells[cellKey(separatorRowId1, labelColId)] = {
      segments: [{ text: '── 本地版本 ──', formats: { bold: true, color: '#3B82F6' } }],
      paragraphFormats: { textAlign: 'center', verticalAlign: 'middle', textIndent: 0, listType: 'none' },
    }
    cells[cellKey(separatorRowId2, labelColId)] = {
      segments: [{ text: '── 云端版本 ──', formats: { bold: true, color: '#10B981' } }],
      paragraphFormats: { textAlign: 'center', verticalAlign: 'middle', textIndent: 0, listType: 'none' },
    }
  }

  for (const rowId of remoteSheet.rowIds) {
    for (const colId of allColIds) {
      const key = cellKey(rowId, colId)
      if (!localRowSet.has(rowId) || !localSheet.cells[key]) {
        cells[key] = remoteSheet.cells[key] || createDefaultCellData()
      }
    }
  }

  const rowHeights: Record<string, number> = { ...localSheet.rowHeights }
  rowHeights[separatorRowId1] = DEFAULT_ROW_HEIGHT
  rowHeights[separatorRowId2] = DEFAULT_ROW_HEIGHT
  for (const rowId of remoteSheet.rowIds) {
    if (!rowHeights[rowId]) {
      rowHeights[rowId] = remoteSheet.rowHeights[rowId] || DEFAULT_ROW_HEIGHT
    }
  }

  const rowIds = [
    ...localSheet.rowIds,
    separatorRowId1,
    separatorRowId2,
    ...remoteSheet.rowIds.filter(id => !localRowSet.has(id)),
  ]

  return {
    id: localSheet.id,
    name: localSheet.name,
    rowIds,
    colIds: allColIds,
    columnWidths,
    rowHeights,
    columnLabels: { ...remoteSheet.columnLabels, ...localSheet.columnLabels },
    cells,
    createdAt: Math.min(localSheet.createdAt, remoteSheet.createdAt),
    updatedAt: Math.max(localSheet.updatedAt, remoteSheet.updatedAt),
  }
}

let conflictCallback: ((docId: string) => void) | null = null

export function setConflictCallback(cb: (docId: string) => void): void {
  conflictCallback = cb
}

function reportConflict(docId: string): void {
  console.log('[reportConflict] 报告文档冲突:', docId)
  if (conflictCallback) {
    conflictCallback(docId)
  }
  useUIStore.getState().showToast('文档存在冲突，已自动合并保留双方内容')
}

export async function syncAllDocuments(userId: string): Promise<{ success: boolean; error: string | null; syncedCount: number; failedCount: number }> {
  console.log('[syncAllDocuments] 同步所有文档, userId:', userId)
  if (!isSyncEnabled()) return { success: false, error: '同步功能未开启', syncedCount: 0, failedCount: 0 }
  try {
    if (!userId) {
      return { success: false, error: '用户未登录，无法同步', syncedCount: 0, failedCount: 0 }
    }

    const bucketCheck = await checkStorageBucket()
    if (!bucketCheck.success) {
      return { success: false, error: bucketCheck.error, syncedCount: 0, failedCount: 0 }
    }

    const localDocs = await getAllLocalDocMetas()
    const cloudFiles = await listUserDocuments(userId)

    let syncedCount = 0
    let failedCount = 0
    const errors: string[] = []

    for (const doc of localDocs) {
      if (doc.isDeleted) continue
      try {
        await updateSyncMeta({ docId: doc.id, userId })

        const result = await syncDocument(doc.id, userId)
        if (result.success) {
          syncedCount++
        } else {
          failedCount++
          if (result.error) errors.push(`${doc.title || doc.id}: ${result.error}`)
        }
      } catch (e) {
        failedCount++
        errors.push(`${doc.title || doc.id}: 同步异常`)
      }
    }

    for (const [docId] of cloudFiles) {
      const localExists = localDocs.some(d => d.id === docId && !d.isDeleted)
      if (!localExists) {
        try {
          const result = await downloadDocument(docId, userId)
          if (result.success) {
            syncedCount++
          } else {
            failedCount++
            if (result.error) errors.push(`${docId}: ${result.error}`)
          }
        } catch (e) {
          failedCount++
          errors.push(`${docId}: 下载异常`)
        }
      }
    }

    const errorMsg = errors.length > 0 ? errors.join('; ') : null
    return { success: failedCount === 0, error: errorMsg, syncedCount, failedCount }
  } catch (e) {
    console.warn('[syncAllDocuments] 同步所有文档异常:', e)
    return { success: false, error: e instanceof Error ? e.message : '同步异常', syncedCount: 0, failedCount: 0 }
  }
}

export async function syncPendingDocuments(): Promise<void> {
  console.log('[syncPendingDocuments] 同步待上传文档')
  if (!isSyncEnabled()) return
  if (!getSyncLock()) {
    console.log('[syncPendingDocuments] 同步锁已被占用，跳过')
    return
  }
  try {
    const allMetas = await getAllSyncMetadatas()
    const pendingMetas = allMetas.filter(m => m.syncStatus === 'pending' && m.userId)

    for (const meta of pendingMetas) {
      let retries = 0
      const maxRetries = 3

      while (retries < maxRetries) {
        try {
          const result = await uploadDocument(meta.docId, meta.userId!)
          if (result.success) break
          retries++
          if (retries < maxRetries) {
            const delay = Math.pow(2, retries) * 1000
            await new Promise(resolve => setTimeout(resolve, delay))
          }
        } catch (e) {
          retries++
          if (retries < maxRetries) {
            const delay = Math.pow(2, retries) * 1000
            await new Promise(resolve => setTimeout(resolve, delay))
          }
        }
      }
    }
  } catch (e) {
    console.warn('[syncPendingDocuments] 同步待上传文档异常:', e)
  } finally {
    releaseSyncLock()
  }
}

let authUnsubscribe: { unsubscribe: () => void } | null = null
let onlineHandler: (() => void) | null = null
let offlineHandler: (() => void) | null = null
let autoSyncInitialized = false

export function startAutoSync(): void {
  console.log('[startAutoSync] 启动自动同步监听')
  if (!isSyncEnabled()) return
  if (autoSyncInitialized) return
  autoSyncInitialized = true

  onlineHandler = () => {
    console.log('[startAutoSync] 网络恢复，触发补传')
    syncPendingDocuments().catch(e => console.warn('[startAutoSync] 补传失败:', e))
  }
  offlineHandler = () => {
    console.log('[startAutoSync] 网络离线')
  }

  window.addEventListener('online', onlineHandler)
  window.addEventListener('offline', offlineHandler)

  try {
    authUnsubscribe = onAuthStateChange((event, session) => {
      console.log('[startAutoSync] 认证状态变化:', event)
      if (event === 'SIGNED_IN' && session?.user?.id) {
        handleUserLogin(session.user.id)
      } else if (event === 'SIGNED_OUT') {
        handleUserLogout()
      }
    })
  } catch (e) {
    console.warn('[startAutoSync] 注册认证监听失败:', e)
  }
}

async function handleUserLogin(userId: string): Promise<void> {
  console.log('[handleUserLogin] 用户登录，静默拉取云端新增文档, userId:', userId)
  try {
    const cloudFiles = await listUserDocuments(userId)
    const localDocs = await getAllLocalDocMetas()

    for (const [docId] of cloudFiles) {
      const localExists = localDocs.some(d => d.id === docId && !d.isDeleted)
      if (!localExists) {
        console.log('[handleUserLogin] 发现云端新增文档，下载:', docId)
        await downloadDocument(docId, userId)
      }
    }

    migrateGuestDocsToUser(userId).catch(e => {
      console.warn('[handleUserLogin] 游客文档迁移检测失败:', e)
    })
  } catch (e) {
    console.warn('[handleUserLogin] 登录后同步处理异常:', e)
  }
}

async function handleUserLogout(): Promise<void> {
  console.log('[handleUserLogout] 用户登出，清理同步状态')
  try {
    const allMetas = await getAllSyncMetadatas()
    for (const meta of allMetas) {
      await updateSyncMeta({
        docId: meta.docId,
        userId: null,
        syncStatus: 'synced',
      })
    }
    releaseSyncLock()
  } catch (e) {
    console.warn('[handleUserLogout] 清理同步状态异常:', e)
  }
}

export function stopAutoSync(): void {
  console.log('[stopAutoSync] 停止自动同步监听')
  if (onlineHandler) {
    window.removeEventListener('online', onlineHandler)
    onlineHandler = null
  }
  if (offlineHandler) {
    window.removeEventListener('offline', offlineHandler)
    offlineHandler = null
  }
  if (authUnsubscribe) {
    authUnsubscribe.unsubscribe()
    authUnsubscribe = null
  }
  autoSyncInitialized = false
  releaseSyncLock()
}

const LAST_GUEST_MIGRATION_KEY = 'lastGuestMigrationUserId'

export async function migrateGuestDocsToUser(userId: string): Promise<void> {
  console.log('[migrateGuestDocsToUser] 检测游客文档迁移, userId:', userId)
  if (!isSyncEnabled()) return
  try {
    if (!userId) return

    const lastMigrationUserId = localStorage.getItem(LAST_GUEST_MIGRATION_KEY)
    if (lastMigrationUserId === userId) return

    const ignoreKey = `ignoreGuestMigration_${userId}`
    if (localStorage.getItem(ignoreKey)) return

    const allMetas = await getAllSyncMetadatas()
    const guestMetas = allMetas.filter(m => !m.userId)

    if (guestMetas.length === 0) {
      localStorage.setItem(LAST_GUEST_MIGRATION_KEY, userId)
      return
    }

    const confirmed = await showGuestMigrationConfirm(guestMetas.length)
    if (!confirmed) {
      localStorage.setItem(ignoreKey, 'true')
      return
    }

    const cloudFiles = await listUserDocuments(userId)
    const cloudDocIds = new Set(cloudFiles.keys())

    for (const meta of guestMetas) {
      if (cloudDocIds.has(meta.docId)) {
        console.log('[migrateGuestDocsToUser] 文档ID与云端冲突，重新生成UUID:', meta.docId)
        const newDocId = `doc_${uuidv4().replace(/-/g, '').substring(0, 6)}`
        const localData = await loadFromLocal(meta.docId)
        if (localData) {
          localData.docId = newDocId
          await saveToLocal(newDocId, localData)
          await updateSyncMeta({
            docId: meta.docId,
            syncStatus: 'synced',
          })
          const newMeta = createDefaultSyncMetadata(newDocId)
          newMeta.userId = userId
          newMeta.syncStatus = 'pending'
          await syncMetaDb.syncMeta.put(newMeta)
        }
      } else {
        await updateSyncMeta({
          docId: meta.docId,
          userId,
          syncStatus: 'pending',
        })
      }
    }

    localStorage.setItem(LAST_GUEST_MIGRATION_KEY, userId)

    syncPendingDocuments().catch(e => {
      console.warn('[migrateGuestDocsToUser] 迁移后补传失败:', e)
    })
  } catch (e) {
    console.warn('[migrateGuestDocsToUser] 游客文档迁移异常:', e)
  }
}

function showGuestMigrationConfirm(docCount: number): Promise<boolean> {
  console.log('[showGuestMigrationConfirm] 显示游客迁移确认框, 文档数:', docCount)
  return new Promise((resolve) => {
    useUIStore.getState().showConfirmDialog({
      title: '迁移游客文档',
      message: `检测到${docCount}个游客文档，是否绑定到当前账号并同步到云端？取消后此账号不再提示。`,
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
    })
  })
}

export async function cleanDeletedDocs(): Promise<{ success: boolean; deletedCount: number; error: string | null }> {
  console.log('[cleanDeletedDocs] 清理已删除文档')
  if (!isSyncEnabled()) return { success: false, deletedCount: 0, error: '同步功能未开启' }
  try {
    const allMetas = await getAllSyncMetadatas()
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000
    let deletedCount = 0

    for (const meta of allMetas) {
      if (meta.isDeleted && meta.deletedAt && meta.deletedAt < thirtyDaysAgo) {
        try {
          await removeFromLocal(meta.docId)
          await syncMetaDb.syncMeta.delete(meta.docId)
          deletedCount++
        } catch (e) {
          console.warn('[cleanDeletedDocs] 删除文档失败:', meta.docId, e)
        }
      }
    }

    return { success: true, deletedCount, error: null }
  } catch (e) {
    return { success: false, deletedCount: 0, error: e instanceof Error ? e.message : '清理异常' }
  }
}

export async function bindDocToUser(docId: string, userId: string): Promise<void> {
  console.log('[bindDocToUser] 绑定文档到用户:', docId, userId)
  await updateSyncMeta({ docId, userId })
}

export async function getPendingDocIds(): Promise<string[]> {
  try {
    const allMetas = await getAllSyncMetadatas()
    return allMetas.filter(m => m.syncStatus === 'pending').map(m => m.docId)
  } catch {
    return []
  }
}
