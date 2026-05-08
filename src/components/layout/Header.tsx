import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTableStore } from '@/stores/useTableStore'
import { useHistoryStore } from '@/stores/useHistoryStore'
import { useUIStore } from '@/stores/useUIStore'
import { useAuthStore } from '@/stores/useAuthStore'
import { ExportMenu } from '@/components/common/ExportMenu'
import { cellKey, createDefaultCellData } from '@/types/table'
import { PasteRowCommand, PasteColCommand } from '@/commands'
import { Undo2, Redo2, Link, MoreVertical, Rows3, Columns3, User, LogOut, KeyRound, Mail, RefreshCw } from 'lucide-react'
import { Tooltip } from '@/components/common/Tooltip'

export const Header: React.FC = () => {
  const navigate = useNavigate()
  const doc = useTableStore(s => s.document)
  const sheet = useTableStore(s => s.getActiveSheet())
  const renameSheet = useTableStore(s => s.renameSheet)
  const showToast = useUIStore(s => s.showToast)
  const undo = useHistoryStore(s => s.undo)
  const redo = useHistoryStore(s => s.redo)
  const canUndo = useHistoryStore(s => s.canUndo)
  const canRedo = useHistoryStore(s => s.canRedo)
  const selectedRowId = useUIStore(s => s.selectedRowId)
  const selectedColId = useUIStore(s => s.selectedColId)
  const copiedData = useUIStore(s => s.copiedData)
  const setCopiedData = useUIStore(s => s.setCopiedData)
  const setSelectedRowId = useUIStore(s => s.setSelectedRowId)
  const setSelectedColId = useUIStore(s => s.setSelectedColId)
  const executeCommand = useTableStore(s => s.executeCommand)
  const authUser = useAuthStore(s => s.user)
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const isEmailVerified = useAuthStore(s => s.isEmailVerified)
  const logout = useAuthStore(s => s.logout)
  const resendVerification = useAuthStore(s => s.resendVerification)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [userMenuPos, setUserMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateDialog, setUpdateDialog] = useState<{ show: boolean; title: string; message: string; canUpdate?: boolean }>({ show: false, title: '', message: '' })
  const inputRef = useRef<HTMLInputElement>(null)
  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const userBtnRef = useRef<HTMLButtonElement>(null)

  const handleStartEdit = () => {
    if (sheet) {
      setTitle(sheet.name)
      setEditing(true)
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }

  const handleFinishEdit = () => {
    setEditing(false)
    if (sheet && title.trim()) renameSheet(sheet.id, title.trim())
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => showToast('分享链接已复制')).catch(() => showToast('复制失败'))
  }

  useEffect(() => {
    if (menuOpen && menuBtnRef.current) {
      const rect = menuBtnRef.current.getBoundingClientRect()
      let top = rect.bottom + 4
      let left = rect.left - 180 + rect.width
      if (left < 8) left = 8
      if (left + 180 > window.innerWidth - 8) left = window.innerWidth - 188
      if (top + 200 > window.innerHeight - 8) top = rect.top - 200 - 4
      if (top < 8) top = 8
      setMenuPos({ top, left })
    }
  }, [menuOpen])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuOpen && menuBtnRef.current && !menuBtnRef.current.contains(e.target as Node)) {
        const panel = window.document.getElementById('header-menu-panel')
        if (panel && panel.contains(e.target as Node)) return
        setMenuOpen(false)
      }
    }
    if (menuOpen) window.document.addEventListener('mousedown', handleClickOutside)
    return () => window.document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const handleCopyRow = () => {
    if (!selectedRowId || !sheet) return
    const cells: Record<string, typeof sheet.cells[string]> = {}
    sheet.colIds.forEach(colId => {
      const key = cellKey(selectedRowId, colId)
      const data = sheet.cells[key]
      cells[key] = data ? JSON.parse(JSON.stringify(data)) : { segments: [], paragraphFormats: {} }
    })
    setCopiedData({
      type: 'row',
      rowId: selectedRowId,
      colIds: [...sheet.colIds],
      cells,
      rowHeight: sheet.rowHeights[selectedRowId] || 36,
    })
    showToast('整行复制成功')
    setMenuOpen(false)
  }

  const handleCopyCol = () => {
    if (!selectedColId || !sheet) return
    const cells: Record<string, typeof sheet.cells[string]> = {}
    sheet.rowIds.forEach(rowId => {
      const key = cellKey(rowId, selectedColId)
      const data = sheet.cells[key]
      cells[key] = data ? JSON.parse(JSON.stringify(data)) : { segments: [], paragraphFormats: {} }
    })
    setCopiedData({
      type: 'col',
      colId: selectedColId,
      rowIds: [...sheet.rowIds],
      cells,
      colWidth: sheet.columnWidths[selectedColId] || 120,
    })
    showToast('整列复制成功')
    setMenuOpen(false)
  }

  const canCopyRow = !!selectedRowId
  const canCopyCol = !!selectedColId

  useEffect(() => {
    if (userMenuOpen && userBtnRef.current) {
      const rect = userBtnRef.current.getBoundingClientRect()
      let top = rect.bottom + 4
      let left = rect.right - 180
      if (left < 8) left = 8
      if (left + 180 > window.innerWidth - 8) left = window.innerWidth - 188
      if (top + 200 > window.innerHeight - 8) top = rect.top - 200 - 4
      if (top < 8) top = 8
      setUserMenuPos({ top, left })
    }
  }, [userMenuOpen])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuOpen && userBtnRef.current && !userBtnRef.current.contains(e.target as Node)) {
        const panel = window.document.getElementById('user-menu-panel')
        if (panel && panel.contains(e.target as Node)) return
        setUserMenuOpen(false)
      }
    }
    if (userMenuOpen) window.document.addEventListener('mousedown', handleClickOutside)
    return () => window.document.removeEventListener('mousedown', handleClickOutside)
  }, [userMenuOpen])

  const handleResendVerify = async () => {
    if (authUser?.email) {
      const ok = await resendVerification(authUser.email)
      if (ok) showToast('验证邮件已重新发送')
    }
    setUserMenuOpen(false)
  }

  const handleLogout = async () => {
    await logout()
    setUserMenuOpen(false)
    showToast('已退出登录')
  }

  const handleCheckForUpdates = async () => {
    const api = (window as unknown as { electronAPI?: { checkForUpdates?: () => Promise<unknown> } }).electronAPI
    if (!api?.checkForUpdates) {
      showToast('当前环境不支持自动更新')
      return
    }
    setCheckingUpdate(true)
    try {
      const result = await api.checkForUpdates() as { status: string; version?: string; currentVersion?: string; message?: string }
      if (result.status === 'available') {
        setUpdateDialog({ show: true, title: '发现新版本', message: `发现新版本 v${result.version}（当前 v${result.currentVersion}），是否立即下载更新？`, canUpdate: true })
      } else if (result.status === 'latest') {
        setUpdateDialog({ show: true, title: '检查更新', message: `当前已是最新版本（v${result.currentVersion}）` })
      } else if (result.status === 'error') {
        setUpdateDialog({ show: true, title: '检查更新', message: result.message || '网络连接失败，请稍后重试' })
      } else {
        setUpdateDialog({ show: true, title: '检查更新', message: result.message || '当前环境不支持自动更新' })
      }
    } catch {
      setUpdateDialog({ show: true, title: '检查更新', message: '网络连接失败，请稍后重试' })
    } finally {
      setCheckingUpdate(false)
    }
  }

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-white shadow-card rounded-btn-lg mx-2 mt-2 mb-1">
      <div className="flex items-center gap-2">
        {editing ? (
          <input ref={inputRef} value={title} onChange={e => setTitle(e.target.value)} onBlur={handleFinishEdit} onKeyDown={e => e.key === 'Enter' && handleFinishEdit()} className="text-lg font-medium text-title bg-transparent border-b-2 border-primary outline-none px-1" autoFocus />
        ) : (
          <h1 onClick={handleStartEdit} className="text-lg font-medium text-title cursor-pointer hover:text-primary transition-colors px-1">{sheet?.name || '未命名表格'}</h1>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Tooltip text="撤销" position="bottom">
          <button onClick={undo} disabled={!canUndo()} className={`p-2 rounded-btn-sm transition-colors btn-press ${canUndo() ? 'text-aux hover:bg-gray-100 hover:text-body' : 'text-weak cursor-not-allowed'}`}>
            <Undo2 size={16} />
          </button>
        </Tooltip>
        <Tooltip text="重做" position="bottom">
          <button onClick={redo} disabled={!canRedo()} className={`p-2 rounded-btn-sm transition-colors btn-press ${canRedo() ? 'text-aux hover:bg-gray-100 hover:text-body' : 'text-weak cursor-not-allowed'}`}>
            <Redo2 size={16} />
          </button>
        </Tooltip>
        <div className="relative">
          <Tooltip text="更多操作" position="bottom">
            <button
              ref={menuBtnRef}
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2 text-aux hover:bg-gray-100 hover:text-body rounded-btn-sm transition-colors btn-press"
            >
              <MoreVertical size={16} />
            </button>
          </Tooltip>
          {menuOpen && (
            <div id="header-menu-panel" className="fixed bg-white shadow-2xl rounded-btn-lg border border-divider py-1 animate-fade-in" style={{ top: menuPos.top, left: menuPos.left, width: 200, zIndex: 99999 }}>
              <Tooltip text="复制整行" subText="复制当前选中的整行内容，支持跨文档粘贴">
                <button
                  onClick={handleCopyRow}
                  disabled={!canCopyRow}
                  className={`w-full flex items-center gap-2 text-left text-xs px-3 py-2.5 transition-colors ${canCopyRow ? 'text-body hover:bg-blue-50' : 'text-weak cursor-not-allowed'}`}
                >
                  <Rows3 size={14} />
                  <span>复制整行</span>
                </button>
              </Tooltip>
              <Tooltip text="复制整列" subText="复制当前选中的整列内容，支持跨文档粘贴">
                <button
                  onClick={handleCopyCol}
                  disabled={!canCopyCol}
                  className={`w-full flex items-center gap-2 text-left text-xs px-3 py-2.5 transition-colors ${canCopyCol ? 'text-body hover:bg-blue-50' : 'text-weak cursor-not-allowed'}`}
                >
                  <Columns3 size={14} />
                  <span>复制整列</span>
                </button>
              </Tooltip>
            </div>
          )}
        </div>
        <div className="w-px h-5 bg-divider mx-1" />
        <Tooltip text="复制分享链接" position="bottom">
          <button onClick={handleCopyLink} className="p-2 text-aux hover:bg-gray-100 hover:text-body rounded-btn-sm transition-colors btn-press">
            <Link size={16} />
          </button>
        </Tooltip>
        <ExportMenu />
        <Tooltip text="检查更新" position="bottom">
          <button
            onClick={handleCheckForUpdates}
            disabled={checkingUpdate}
            className={`p-2 rounded-btn-sm transition-colors btn-press ${checkingUpdate ? 'text-weak cursor-wait' : 'text-aux hover:bg-gray-100 hover:text-body'}`}
          >
            <RefreshCw size={16} className={checkingUpdate ? 'animate-spin' : ''} />
          </button>
        </Tooltip>
        <div className="w-px h-5 bg-divider mx-1" />
        {isAuthenticated ? (
          <div className="relative">
            <button
              ref={userBtnRef}
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-1.5 px-2 py-1.5 text-xs text-aux hover:bg-gray-100 rounded-btn-sm transition-colors btn-press"
            >
              <User size={14} />
              <span className="hidden sm:inline max-w-[100px] truncate">{authUser?.email?.split('@')[0]}</span>
              {!isEmailVerified && <Mail size={12} className="text-amber-500" />}
            </button>
            {userMenuOpen && (
              <div id="user-menu-panel" className="fixed bg-white shadow-2xl rounded-btn-lg border border-divider py-1 animate-fade-in" style={{ top: userMenuPos.top, left: userMenuPos.left, width: 180, zIndex: 99999 }}>
                <div className="px-3 py-2 border-b border-divider">
                  <p className="text-xs text-body truncate">{authUser?.email}</p>
                  {!isEmailVerified && (
                    <button onClick={handleResendVerify} className="text-amber-500 text-[10px] hover:underline mt-0.5">邮箱未验证，点击重发</button>
                  )}
                </div>
                <button onClick={() => { navigate('/change-password'); setUserMenuOpen(false) }} className="w-full flex items-center gap-2 text-left text-xs px-3 py-2.5 text-body hover:bg-gray-50 transition-colors">
                  <KeyRound size={14} />
                  <span>修改密码</span>
                </button>
                <button onClick={handleLogout} className="w-full flex items-center gap-2 text-left text-xs px-3 py-2.5 text-red-500 hover:bg-red-50 transition-colors">
                  <LogOut size={14} />
                  <span>退出登录</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <button onClick={() => navigate('/login')} className="px-2.5 py-1.5 text-xs text-aux hover:bg-gray-100 rounded-btn-sm transition-colors btn-press">登录</button>
            <button onClick={() => navigate('/register')} className="px-2.5 py-1.5 text-xs text-white bg-primary hover:bg-blue-600 rounded-btn-sm transition-colors btn-press">注册</button>
          </div>
        )}
      </div>

      {updateDialog.show && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/30" onClick={() => setUpdateDialog(prev => ({ ...prev, show: false }))}>
          <div className="bg-white rounded-btn-lg shadow-2xl border border-divider p-6 min-w-[320px] max-w-[400px]" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-medium text-title mb-2">{updateDialog.title}</h3>
            <p className="text-sm text-aux mb-5">{updateDialog.message}</p>
            <div className="flex justify-end gap-2">
              {updateDialog.canUpdate ? (
                <>
                  <button onClick={() => setUpdateDialog(prev => ({ ...prev, show: false }))} className="px-4 py-2 text-sm text-aux hover:bg-gray-100 rounded-btn-sm transition-colors">以后再说</button>
                  <button onClick={() => { setUpdateDialog(prev => ({ ...prev, show: false })) }} className="px-4 py-2 text-sm text-white bg-primary hover:bg-blue-600 rounded-btn-sm transition-colors">立即更新</button>
                </>
              ) : (
                <button onClick={() => setUpdateDialog(prev => ({ ...prev, show: false }))} className="px-4 py-2 text-sm text-white bg-primary hover:bg-blue-600 rounded-btn-sm transition-colors">确定</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
