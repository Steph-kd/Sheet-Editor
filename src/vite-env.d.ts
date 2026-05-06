/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_APP_URL: string
  /** 多端数据同步功能开关 */
  readonly VITE_ENABLE_SYNC: 'true' | 'false'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
