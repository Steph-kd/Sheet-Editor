import { createClient, SupabaseClient, type User, type Session, type AuthChangeEvent } from '@supabase/supabase-js'
import { DocumentData } from '@/types/table'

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

export async function saveToCloud(docId: string, data: DocumentData): Promise<boolean> {
  const client = getSupabase()
  if (!client) return false
  try {
    const { error } = await client
      .from('documents')
      .upsert({
        id: docId,
        doc_data: data,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })
    if (error) {
      console.warn('云端保存失败:', error)
      return false
    }
    return true
  } catch (e) {
    console.warn('云端保存异常:', e)
    return false
  }
}

export async function loadFromCloud(docId: string): Promise<DocumentData | null> {
  const client = getSupabase()
  if (!client) return null
  try {
    const { data, error } = await client
      .from('documents')
      .select('doc_data, updated_at')
      .eq('id', docId)
      .single()
    if (error || !data) return null
    return data.doc_data as DocumentData
  } catch (e) {
    console.warn('云端读取异常:', e)
    return null
  }
}
