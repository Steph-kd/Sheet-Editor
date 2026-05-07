import { create } from 'zustand'
import { CellData, CharFormats } from '@/types/table'

interface SelectedCell {
  rowId: string
  colId: string
}

interface CopiedRowData {
  type: 'row'
  rowId: string
  colIds: string[]
  cells: Record<string, CellData>
  rowHeight: number
}

interface CopiedColData {
  type: 'col'
  colId: string
  rowIds: string[]
  cells: Record<string, CellData>
  colWidth: number
}

type CopiedData = CopiedRowData | CopiedColData | null

interface ConfirmDialog {
  title: string
  message: string
  onConfirm: () => void
  onCancel?: () => void
}

interface UIState {
  selectedCell: SelectedCell | null
  sidebarVisible: boolean
  sidebarPosition: 'left' | 'right'
  sidebarWidth: number
  isMobile: boolean
  toast: string
  toastMessage: string
  toastType: 'action' | 'autosave'
  confirmDialog: ConfirmDialog | null
  mobilePanelHeight: number
  selectedRowId: string | null
  selectedColId: string | null
  copiedData: CopiedData
  formatBrushActive: boolean
  formatBrushFormats: CharFormats | null
  formatBrushPersistent: boolean
  setFormatBrushActive: (v: boolean) => void
  setFormatBrushFormats: (f: CharFormats | null) => void
  setFormatBrushPersistent: (v: boolean) => void
  setSelectedCell: (cell: SelectedCell | null) => void
  setSidebarVisible: (v: boolean) => void
  setSidebarPosition: (p: 'left' | 'right') => void
  setSidebarWidth: (w: number) => void
  setIsMobile: (v: boolean) => void
  showToast: (msg: string, type?: 'action' | 'autosave') => void
  showConfirmDialog: (dialog: ConfirmDialog) => void
  hideConfirmDialog: () => void
  setMobilePanelHeight: (h: number) => void
  setSelectedRowId: (id: string | null) => void
  setSelectedColId: (id: string | null) => void
  setCopiedData: (data: CopiedData) => void
}

export const useUIStore = create<UIState>((set) => ({
  selectedCell: null,
  sidebarVisible: true,
  sidebarPosition: 'right',
  sidebarWidth: 340,
  isMobile: window.innerWidth < 768,
  toast: '',
  toastMessage: '',
  toastType: 'action' as const,
  confirmDialog: null,
  mobilePanelHeight: 300,
  selectedRowId: null,
  selectedColId: null,
  copiedData: null,
  formatBrushActive: false,
  formatBrushFormats: null,
  formatBrushPersistent: false,
  setSelectedCell: (cell) => set({ selectedCell: cell, selectedRowId: null, selectedColId: null }),
  setSidebarVisible: (v) => set({ sidebarVisible: v }),
  setSidebarPosition: (p) => set({ sidebarPosition: p }),
  setSidebarWidth: (w) => set({ sidebarWidth: w }),
  setIsMobile: (v) => set({ isMobile: v }),
  showToast: (msg, type = 'action') => {
    set({ toast: msg, toastMessage: msg, toastType: type || 'action' })
    setTimeout(() => set({ toast: '', toastMessage: '', toastType: 'action' }), 2000)
  },
  showConfirmDialog: (dialog) => set({ confirmDialog: dialog }),
  hideConfirmDialog: () => set({ confirmDialog: null }),
  setMobilePanelHeight: (h) => set({ mobilePanelHeight: h }),
  setSelectedRowId: (id) => set({ selectedRowId: id, selectedColId: null }),
  setSelectedColId: (id) => set({ selectedColId: id, selectedRowId: null }),
  setCopiedData: (data) => set({ copiedData: data }),
  setFormatBrushActive: (v) => set({ formatBrushActive: v }),
  setFormatBrushFormats: (f) => set({ formatBrushFormats: f }),
  setFormatBrushPersistent: (v) => set({ formatBrushPersistent: v }),
}))
