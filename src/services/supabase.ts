import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { DocumentData } from '@/types/table'

let supabase: SupabaseClient | null = null

function getSupabase(): SupabaseClient | null {
  if (supabase) return supabase
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return null
  supabase = createClient(url, key)
  return supabase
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

export function isCloudAvailable(): boolean {
  return getSupabase() !== null
}
