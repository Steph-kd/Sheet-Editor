import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useAppearanceStore } from '@/stores/useAppearanceStore'

const PRESET_COLORS = [
  '#FFFFFF', '#F5F5F5', '#FAFAF5', '#F0F5FF',
  '#F5FFFA', '#F8F5FF', '#FFFDF0', '#F8F8F8',
]

const COLOR_NAMES: Record<string, string> = {
  '#FFFFFF': '纯白',
  '#F5F5F5': '浅灰',
  '#FAFAF5': '暖白',
  '#F0F5FF': '浅蓝',
  '#F5FFFA': '浅绿',
  '#F8F5FF': '浅紫',
  '#FFFDF0': '浅黄',
  '#F8F8F8': '极浅灰',
}

export const ShirtIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3 L6 5 L2 7 L4 11 L6 10 L6 21 L18 21 L18 10 L20 11 L22 7 L18 5 L16 3 Z" />
    <path d="M8 3 Q12 6 16 3" />
  </svg>
)

const isElectron = () => !!(window as unknown as { electronAPI?: unknown }).electronAPI

export const TopbarHoverPicker: React.FC = () => {
  const [colorPanelOpen, setColorPanelOpen] = useState(false)
  const [customColor, setCustomColor] = useState('#e5e8e8')
  const [panelPos, setPanelPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const topbarBg = useAppearanceStore(s => s.topbarBg)
  const setTopbarBg = useAppearanceStore(s => s.setTopbarBg)
  const colorBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (colorPanelOpen && colorBtnRef.current) {
      const rect = colorBtnRef.current.getBoundingClientRect()
      const panelWidth = 200
      const panelHeight = 220
      let top = rect.bottom + 4
      let left = rect.right - panelWidth
      if (left < 8) left = 8
      if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8
      if (top + panelHeight > window.innerHeight - 8) top = rect.top - panelHeight - 4
      if (top < 8) top = 8
      setPanelPos({ top, left })
    }
  }, [colorPanelOpen])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (colorPanelOpen && colorBtnRef.current && !colorBtnRef.current.contains(e.target as Node)) {
        const panel = document.getElementById('topbar-color-panel')
        if (panel && panel.contains(e.target as Node)) return
        setColorPanelOpen(false)
      }
    }
    if (colorPanelOpen) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [colorPanelOpen])

  const handleColorSelect = useCallback((color: string) => {
    setTopbarBg(color)
    setColorPanelOpen(false)
  }, [setTopbarBg])

  const handleCustomColor = useCallback(() => {
    setTopbarBg(customColor)
    setColorPanelOpen(false)
  }, [customColor, setTopbarBg])

  if (!isElectron()) return null

  return (
    <>
      <button
        ref={colorBtnRef}
        className="topbar-hover-icon"
        onClick={() => setColorPanelOpen(!colorPanelOpen)}
        title="调整顶部颜色"
      >
        <ShirtIcon size={14} color="#999999" />
      </button>
      {colorPanelOpen && (
        <div
          id="topbar-color-panel"
          className="topbar-color-panel"
          style={{ top: panelPos.top, left: panelPos.left }}
        >
          <div className="topbar-color-grid">
            {PRESET_COLORS.map(c => (
              <button
                key={c}
                className="topbar-color-swatch"
                style={{
                  backgroundColor: c,
                  border: topbarBg.toLowerCase() === c.toLowerCase() ? '2px solid #3B82F6' : c === '#FFFFFF' ? '1px solid #D1D5DB' : '1px solid transparent',
                  boxShadow: topbarBg.toLowerCase() === c.toLowerCase() ? '0 0 0 2px rgba(59,130,246,0.3)' : undefined,
                }}
                title={COLOR_NAMES[c] || ''}
                onClick={() => handleColorSelect(c)}
              />
            ))}
          </div>
          <div className="topbar-color-custom">
            <input
              type="color"
              value={customColor}
              onChange={e => setCustomColor(e.target.value)}
              className="topbar-color-input"
            />
            <span className="topbar-color-label">自定义颜色</span>
            <button className="topbar-color-confirm" onClick={handleCustomColor}>确定</button>
          </div>
        </div>
      )}
    </>
  )
}

export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)
  const topbarBg = useAppearanceStore(s => s.topbarBg)

  useEffect(() => {
    const api = (window as unknown as { electronAPI?: { onWindowMaximize?: (cb: (m: boolean) => void) => () => void; windowIsMaximized?: () => Promise<boolean> } }).electronAPI
    let cleanup: (() => void) | undefined
    if (api?.onWindowMaximize) {
      cleanup = api.onWindowMaximize((maximized: boolean) => setIsMaximized(maximized))
    }
    if (api?.windowIsMaximized) {
      api.windowIsMaximized().then((m: boolean) => setIsMaximized(m))
    }
    return () => { cleanup?.() }
  }, [])

  const handleMinimize = useCallback(() => {
    const api = (window as unknown as { electronAPI?: { windowMinimize?: () => void } }).electronAPI
    api?.windowMinimize?.()
  }, [])

  const handleMaximize = useCallback(() => {
    const api = (window as unknown as { electronAPI?: { windowMaximize?: () => void } }).electronAPI
    api?.windowMaximize?.()
  }, [])

  const handleClose = useCallback(() => {
    const api = (window as unknown as { electronAPI?: { windowClose?: () => void } }).electronAPI
    api?.windowClose?.()
  }, [])

  if (!isElectron()) return null

  return (
    <>
      <div
        className="titlebar"
        style={{ backgroundColor: topbarBg, transition: 'background-color 0.2s ease' }}
      >
        <div className="titlebar-spacer" />
        <div className="titlebar-buttons">
          <button className="titlebar-btn" onClick={handleMinimize} title="最小化">
            <svg width="12" height="12" viewBox="0 0 12 12">
              <line x1="2" y1="6" x2="10" y2="6" stroke="#333" strokeWidth="1.2" />
            </svg>
          </button>
          <button className="titlebar-btn" onClick={handleMaximize} title={isMaximized ? '还原' : '最大化'}>
            {isMaximized ? (
              <svg width="12" height="12" viewBox="0 0 12 12">
                <rect x="3" y="1" width="8" height="8" fill="none" stroke="#333" strokeWidth="1.2" />
                <rect x="1" y="3" width="8" height="8" fill={topbarBg} stroke="#333" strokeWidth="1.2" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 12 12">
                <rect x="1" y="1" width="10" height="10" fill="none" stroke="#333" strokeWidth="1.2" />
              </svg>
            )}
          </button>
          <button className="titlebar-btn titlebar-btn-close" onClick={handleClose} title="关闭">
            <svg width="12" height="12" viewBox="0 0 12 12">
              <line x1="2" y1="2" x2="10" y2="10" stroke="#333" strokeWidth="1.2" />
              <line x1="10" y1="2" x2="2" y2="10" stroke="#333" strokeWidth="1.2" />
            </svg>
          </button>
        </div>
      </div>
      <div className="titlebar-divider" />
    </>
  )
}
