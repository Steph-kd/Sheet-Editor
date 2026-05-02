import React from 'react'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { MobilePanel } from '@/components/layout/MobilePanel'
import { SheetTabs } from '@/components/sheets/SheetTabs'
import { TableEditor } from '@/components/table/TableEditor'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Toast } from '@/components/common/Toast'
import { useUIStore } from '@/stores/useUIStore'
import { useTableStore } from '@/stores/useTableStore'
import { useAutoSave } from '@/hooks/useAutoSave'
import { useKeyboard } from '@/hooks/useKeyboard'
import { useResponsive } from '@/hooks/useResponsive'
import { useDocId } from '@/hooks/useDocId'

const App: React.FC = () => {
  const document = useTableStore(s => s.document)
  const confirmDialog = useUIStore(s => s.confirmDialog)
  const hideConfirmDialog = useUIStore(s => s.hideConfirmDialog)
  const sidebarVisible = useUIStore(s => s.sidebarVisible)
  const sidebarPosition = useUIStore(s => s.sidebarPosition)
  const sidebarWidth = useUIStore(s => s.sidebarWidth)
  const isMobile = useUIStore(s => s.isMobile)

  useDocId()
  useAutoSave()
  useKeyboard()
  useResponsive()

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
      <Header />
      <SheetTabs />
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
    </div>
  )
}

export default App
