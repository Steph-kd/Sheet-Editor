import { createClient, SupabaseClient, type Session, type AuthChangeEvent } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

let supabase: SupabaseClient | null = null

export function getSupabase(): SupabaseClient | null {
  if (supabase) return supabase
  if (!supabaseUrl || !supabaseAnonKey) return null
  supabase = createClient(supabaseUrl, supabaseAnonKey)
  return supabase
}

export function isCloudAvailable(): boolean {
  return getSupabase() !== null
}

export async function signUp(email: string, password: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin
    const { error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${appUrl}/auth/callback` },
    })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '注册异常' }
  }
}

export async function resendVerificationEmail(email: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin
    const { error } = await client.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${appUrl}/auth/callback` },
    })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '重发验证邮件异常' }
  }
}

export async function signIn(email: string, password: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '登录异常' }
  }
}

export async function signOut(scope: 'local' | 'global' = 'local'): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const { error } = await client.auth.signOut({ scope })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '退出登录异常' }
  }
}

export async function sendResetPasswordEmail(email: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/reset-password`,
    })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '发送重置邮件异常' }
  }
}

export async function updatePassword(newPassword: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const { error } = await client.auth.updateUser({ password: newPassword })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '更新密码异常' }
  }
}

export interface LocalUser {
  id: string
  email: string
  emailVerified: boolean
}

export async function getCurrentUser(): Promise<LocalUser | null> {
  const client = getSupabase()
  if (!client) return null
  try {
    const { data: { user } } = await client.auth.getUser()
    if (!user) return null
    return {
      id: user.id,
      email: user.email ?? '',
      emailVerified: !!user.email_confirmed_at,
    }
  } catch {
    return null
  }
}

export async function setSessionFromToken(accessToken: string, refreshToken: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const { error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
    if (error) return { success: false, error: error.message }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : '设置会话异常' }
  }
}

export type AuthStateCallback = (event: AuthChangeEvent, session: Session | null) => void

export function onAuthStateChange(callback: AuthStateCallback): { unsubscribe: () => void } | null {
  const client = getSupabase()
  if (!client) return null
  const { data: { subscription } } = client.auth.onAuthStateChange(callback)
  return subscription
}

export interface StorageFileInfo {
  name: string
  updatedAt: string
}

export async function uploadToStorage(userId: string, docId: string, content: string): Promise<{ success: boolean; error: string | null }> {
  console.log('[uploadToStorage] 上传文档到Storage:', docId)
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const filePath = `${userId}/${docId}.json`
    const blob = new Blob([content], { type: 'application/json' })
    const { error } = await client.storage
      .from('documents')
      .upload(filePath, blob, {
        upsert: true,
        contentType: 'application/json',
      })
    if (error) {
      if (error.message?.includes('409') || error.message?.includes('already exists') || error.message?.includes('not found') || error.message?.includes('404')) {
        console.log('[uploadToStorage] 上传冲突，回退到更新逻辑')
        const { error: updateError } = await client.storage
          .from('documents')
          .update(filePath, blob, {
            upsert: true,
            contentType: 'application/json',
          })
        if (updateError) {
          return { success: false, error: `Storage更新失败: ${updateError.message}` }
        }
        return { success: true, error: null }
      }
      if (error.message?.includes('401') || error.message?.includes('JWT')) {
        return { success: false, error: '未登录，请先登录后再同步' }
      }
      if (error.message?.includes('403') || error.message?.includes('policy') || error.message?.includes('RLS')) {
        return { success: false, error: 'RLS权限配置错误，请检查Storage桶策略' }
      }
      return { success: false, error: `Storage上传失败: ${error.message}` }
    }
    return { success: true, error: null }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Storage上传异常'
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('network')) {
      return { success: false, error: '网络错误，请检查网络连接' }
    }
    return { success: false, error: msg }
  }
}

export async function downloadFromStorage(userId: string, docId: string): Promise<{ success: boolean; data: string | null; error: string | null }> {
  console.log('[downloadFromStorage] 从Storage下载文档:', docId)
  const client = getSupabase()
  if (!client) return { success: false, data: null, error: 'Supabase未配置' }
  try {
    const filePath = `${userId}/${docId}.json`
    const { data, error } = await client.storage
      .from('documents')
      .download(filePath)
    if (error) {
      if (error.message?.includes('404') || error.message?.includes('Not found')) {
        return { success: false, data: null, error: '云端文档不存在' }
      }
      if (error.message?.includes('401') || error.message?.includes('JWT')) {
        return { success: false, data: null, error: '未登录，请先登录后再同步' }
      }
      if (error.message?.includes('403') || error.message?.includes('policy')) {
        return { success: false, data: null, error: 'RLS权限配置错误，请检查Storage桶策略' }
      }
      return { success: false, data: null, error: `Storage下载失败: ${error.message}` }
    }
    if (!data) {
      return { success: false, data: null, error: '云端文档数据为空' }
    }
    const text = await data.text()
    return { success: true, data: text, error: null }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Storage下载异常'
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('network')) {
      return { success: false, data: null, error: '网络错误，请检查网络连接' }
    }
    return { success: false, data: null, error: msg }
  }
}

export async function listStorageDocuments(userId: string): Promise<{ success: boolean; files: StorageFileInfo[]; error: string | null }> {
  console.log('[listStorageDocuments] 列出用户云端文档:', userId)
  const client = getSupabase()
  if (!client) return { success: false, files: [], error: 'Supabase未配置' }
  try {
    const { data, error } = await client.storage
      .from('documents')
      .list(userId, {
        limit: 1000,
        sortBy: { column: 'updated_at', order: 'desc' },
      })
    if (error) {
      return { success: false, files: [], error: `Storage列表查询失败: ${error.message}` }
    }
    if (!data) {
      return { success: true, files: [], error: null }
    }
    const files: StorageFileInfo[] = data
      .filter((item) => item.name.endsWith('.json') && item.id !== null && !item.id!.startsWith('..'))
      .map((item) => ({
        name: item.name,
        updatedAt: item.updated_at || new Date().toISOString(),
      }))
    return { success: true, files, error: null }
  } catch (e) {
    return { success: false, files: [], error: e instanceof Error ? e.message : 'Storage列表查询异常' }
  }
}

export async function deleteFromStorage(userId: string, docId: string): Promise<{ success: boolean; error: string | null }> {
  console.log('[deleteFromStorage] 从Storage删除文档:', docId)
  const client = getSupabase()
  if (!client) return { success: false, error: 'Supabase未配置' }
  try {
    const filePath = `${userId}/${docId}.json`
    const { error } = await client.storage
      .from('documents')
      .remove([filePath])
    if (error) {
      return { success: false, error: `Storage删除失败: ${error.message}` }
    }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Storage删除异常' }
  }
}

export async function getServerTimestamp(): Promise<{ success: boolean; timestamp: string | null; error: string | null }> {
  console.log('[getServerTimestamp] 获取Supabase服务器时间')
  const client = getSupabase()
  if (!client) return { success: false, timestamp: null, error: 'Supabase未配置' }
  try {
    const { data, error } = await client.rpc('get_server_timestamp')
    if (error) {
      const fallback = new Date().toISOString()
      console.warn('[getServerTimestamp] RPC调用失败，使用近似时间:', error.message)
      return { success: true, timestamp: fallback, error: null }
    }
    return { success: true, timestamp: data as string, error: null }
  } catch (e) {
    const fallback = new Date().toISOString()
    console.warn('[getServerTimestamp] 获取服务器时间异常，使用近似时间:', e)
    return { success: true, timestamp: fallback, error: null }
  }
}

export async function checkStorageBucket(): Promise<{ success: boolean; error: string | null }> {
  console.log('[checkStorageBucket] 校验Storage桶和环境变量')
  if (!supabaseUrl || !supabaseAnonKey) {
    return { success: false, error: 'Supabase环境变量未配置，请检查VITE_SUPABASE_URL和VITE_SUPABASE_ANON_KEY' }
  }
  const client = getSupabase()
  if (!client) {
    return { success: false, error: 'Supabase客户端初始化失败' }
  }
  try {
    const { data, error } = await client.storage.getBucket('documents')
    if (error) {
      if (error.message?.includes('not found') || error.message?.includes('does not exist')) {
        return { success: false, error: 'Storage桶"documents"不存在，请在Supabase控制台手动创建' }
      }
      return { success: false, error: `Storage桶校验失败: ${error.message}` }
    }
    if (!data) {
      return { success: false, error: 'Storage桶"documents"不存在，请在Supabase控制台手动创建' }
    }
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Storage桶校验异常' }
  }
}
