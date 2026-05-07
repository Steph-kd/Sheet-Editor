import React, { useState, useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { MobilePanel } from '@/components/layout/MobilePanel'
import { SheetTabs } from '@/components/sheets/SheetTabs'
import { TableEditor } from '@/components/table/TableEditor'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Toast } from '@/components/common/Toast'
import { TitleBar, TopbarHoverPicker } from '@/components/layout/TitleBar'
import { SearchBar } from '@/components/search/SearchBar'
import { useUIStore } from '@/stores/useUIStore'
import { useTableStore } from '@/stores/useTableStore'
import { useAppearanceStore } from '@/stores/useAppearanceStore'
import { useAutoSave } from '@/hooks/useAutoSave'
import { useKeyboard } from '@/hooks/useKeyboard'
import { useResponsive } from '@/hooks/useResponsive'
import { useDocId } from '@/hooks/useDocId'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { usePrivateModeDetection } from '@/hooks/usePrivateModeDetection'
import { requireAuth } from '@/components/auth/AuthGuard'
import AuthCallback from '@/views/AuthCallback'
import Login from '@/views/Login'
import Register from '@/views/Register'
import ForgetPassword from '@/views/ForgetPassword'
import ResetPassword from '@/views/ResetPassword'
import ChangePassword from '@/views/ChangePassword'

const EditorPage: React.FC = () => {
  const document = useTableStore(s => s.document)
  const confirmDialog = useUIStore(s => s.confirmDialog)
  const hideConfirmDialog = useUIStore(s => s.hideConfirmDialog)
  const sidebarVisible = useUIStore(s => s.sidebarVisible)
  const sidebarPosition = useUIStore(s => s.sidebarPosition)
  const isMobile = useUIStore(s => s.isMobile)
  const topbarBg = useAppearanceStore(s => s.topbarBg)
  const [searchVisible, setSearchVisible] = useState(false)

  useDocId()
  useAutoSave()
  useKeyboard()
  useResponsive()
  useNetworkStatus()
  usePrivateModeDetection()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        setSearchVisible(prev => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (!document) {
    return (
      <div className="h-screen flex items-center justify-center bg-bg">
        <div className="text-weak text-sm">加载中...</div>
      </div>
    )
  }

  const showSidebar = sidebarVisible && !isMobile

  return (
    <div className="h-screen flex flex-col bg-bg overflow-hidden">
      <TitleBar />
      <div className="relative topbar-hover-zone" style={{ backgroundColor: topbarBg, transition: 'background-color 0.2s ease' }}>
        <Header />
        <SheetTabs />
        <TopbarHoverPicker />
      </div>
      <div className="flex-1 mx-2 mb-2 overflow-hidden flex min-h-0">
        {showSidebar && sidebarPosition === 'left' && <Sidebar />}
        <div className="flex-1 bg-white rounded-btn-lg shadow-card overflow-hidden min-w-0 flex flex-col">
          <TableEditor />
        </div>
        {showSidebar && sidebarPosition === 'right' && <Sidebar />}
      </div>
      <MobilePanel />
      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={confirmDialog.onConfirm}
          onCancel={confirmDialog.onCancel || hideConfirmDialog}
        />
      )}
      <Toast />
      <SearchBar visible={searchVisible} onClose={() => setSearchVisible(false)} />
    </div>
  )
}

const ChangePasswordAuth = requireAuth(ChangePassword)

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forget-password" element={<ForgetPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/change-password" element={<ChangePasswordAuth />} />
      <Route path="*" element={<EditorPage />} />
    </Routes>
  )
}

export default App
