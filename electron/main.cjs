const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

let autoUpdater = null
if (app.isPackaged) {
  try {
    autoUpdater = require('electron-updater').autoUpdater
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
  } catch {
    autoUpdater = null
  }
}

if (process.platform === 'win32') {
  app.setAppUserModelId('简易表格')
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  const stateFilePath = path.join(app.getPath('userData'), 'window-state.json')

function loadWindowState() {
  try {
    if (fs.existsSync(stateFilePath)) {
      const data = JSON.parse(fs.readFileSync(stateFilePath, 'utf-8'))
      return data.mainWindow || { width: 1200, height: 800, isMaximized: false }
    }
  } catch (e) {
    // 读取窗口状态失败静默处理
  }
  return { width: 1200, height: 800, isMaximized: false }
}

function saveWindowState(state) {
  try {
    const dir = path.dirname(stateFilePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(stateFilePath, JSON.stringify({ mainWindow: state }, null, 2), 'utf-8')
  } catch (e) {
    // 保存窗口状态失败静默处理
  }
}

let mainWindow = null
let tray = null
let saveTimer = null

function getWindowState() {
  return loadWindowState()
}

function debounceSaveWindowState(win) {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      const bounds = win.getBounds()
      const isMaximized = win.isMaximized()
      saveWindowState({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized,
      })
    } catch (e) {
      // 保存窗口状态失败静默处理
    }
  }, 500)
}

function createMainWindow() {
  const state = getWindowState()

  const win = new BrowserWindow({
    x: state.x,
    y: state.y,
    width: state.width,
    height: state.height,
    frame: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
    minWidth: 800,
    minHeight: 600,
  })

  if (state.isMaximized) {
    win.maximize()
  }

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  } else {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
    win.loadURL(devUrl)
  }

  win.once('ready-to-show', () => {
    win.show()
  })

  win.on('close', (e) => {
    e.preventDefault()
    win.hide()
  })

  win.on('resize', () => debounceSaveWindowState(win))
  win.on('move', () => debounceSaveWindowState(win))

  win.on('maximize', () => {
    win.webContents.send('window-maximize-changed', true)
  })
  win.on('unmaximize', () => {
    win.webContents.send('window-maximize-changed', false)
  })

  return win
}

function createTray() {
  const iconPath = path.join(__dirname, '../public/icon.png')
  let icon
  try {
    if (fs.existsSync(iconPath)) {
      icon = nativeImage.createFromPath(iconPath)
      if (icon.isEmpty()) {
        icon = nativeImage.createEmpty()
      }
    } else {
      icon = nativeImage.createEmpty()
    }
  } catch {
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => { if (mainWindow) mainWindow.show() } },
    { type: 'separator' },
    { label: '退出', click: () => {
      if (mainWindow) {
        mainWindow.removeAllListeners('close')
        mainWindow.close()
      }
      app.quit()
    }},
  ])
  tray.setToolTip('简易表格')
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => { if (mainWindow) mainWindow.show() })
}

function setupMenu() {
  const isMac = process.platform === 'darwin'
  const template = []

  if (isMac) {
    template.push({
      label: app.name,
      submenu: [
        { label: '退出', accelerator: 'Cmd+Q', click: () => {
          if (mainWindow) {
            mainWindow.removeAllListeners('close')
            mainWindow.close()
          }
          app.quit()
        }},
      ],
    })
  }

  template.push({
    label: '文件',
    submenu: [
      { label: '检查更新...', click: () => {
        if (autoUpdater) {
          remindLaterToday = false
          autoUpdater.checkForUpdates().catch(() => {
            dialog.showMessageBox(mainWindow, { type: 'info', title: '检查更新', message: '当前已是最新版本', buttons: ['确定'] })
          })
        } else {
          dialog.showMessageBox(mainWindow, { type: 'info', title: '检查更新', message: '当前为开发模式，不支持自动更新', buttons: ['确定'] })
        }
      }},
      { type: 'separator' },
      { label: '退出', accelerator: isMac ? 'Cmd+Q' : 'Alt+F4', click: () => {
        if (mainWindow) {
          mainWindow.removeAllListeners('close')
          mainWindow.close()
        }
        app.quit()
      }},
    ],
  })

  template.push({
    label: '编辑',
    submenu: [
      { label: '撤销', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
      { label: '重做', accelerator: 'CmdOrCtrl+Shift+Z', role: 'redo' },
      { type: 'separator' },
      { label: '剪切', accelerator: 'CmdOrCtrl+X', role: 'cut' },
      { label: '复制', accelerator: 'CmdOrCtrl+C', role: 'copy' },
      { label: '粘贴', accelerator: 'CmdOrCtrl+V', role: 'paste' },
      { label: '全选', accelerator: 'CmdOrCtrl+A', role: 'selectAll' },
    ],
  })

  if (!app.isPackaged) {
    template.push({
      label: '视图',
      submenu: [
        { label: '开发者工具', accelerator: 'F12', click: () => { if (mainWindow) mainWindow.webContents.toggleDevTools() } },
        { type: 'separator' },
        { label: '刷新', accelerator: 'CmdOrCtrl+R', click: () => { if (mainWindow) mainWindow.webContents.reload() } },
      ],
    })
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function setupIpc() {
  ipcMain.on('window-minimize', () => { if (mainWindow) mainWindow.minimize() })
  ipcMain.on('window-maximize', () => {
    if (!mainWindow) return
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow.maximize()
    }
  })
  ipcMain.on('window-close', () => { if (mainWindow) mainWindow.hide() })
  ipcMain.handle('window-is-maximized', () => mainWindow ? mainWindow.isMaximized() : false)

  ipcMain.handle('open-etable-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [{ name: '表格文件', extensions: ['etable'] }],
    })
    if (result.canceled || result.filePaths.length === 0) return null
    try {
      const content = fs.readFileSync(result.filePaths[0], 'utf-8')
      return { path: result.filePaths[0], content }
    } catch {
      return null
    }
  })

  ipcMain.handle('save-etable-file', async (_event, filePath, content) => {
    try {
      if (!filePath) {
        const result = await dialog.showSaveDialog(mainWindow, {
          filters: [{ name: '表格文件', extensions: ['etable'] }],
        })
        if (result.canceled || !result.filePath) return null
        filePath = result.filePath
      }
      fs.writeFileSync(filePath, content, 'utf-8')
      return filePath
    } catch {
      return null
    }
  })
}

let updateDownloaded = false
let remindLaterToday = false

function setupAutoUpdater() {
  if (!autoUpdater) return

  autoUpdater.on('update-available', (info) => {
    if (remindLaterToday) return
    const version = info.version || '未知'
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: '发现新版本',
      message: `发现新版本 v${version}`,
      detail: '是否立即下载更新？',
      buttons: ['立即更新', '稍后提醒'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    }).then(({ response }) => {
      if (response === 0) {
        autoUpdater.downloadUpdate()
      } else {
        remindLaterToday = true
      }
    }).catch(() => {})
  })

  autoUpdater.on('download-progress', (progressInfo) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-download-progress', {
        percent: Math.round(progressInfo.percent),
        transferred: progressInfo.transferred,
        total: progressInfo.total,
      })
    }
  })

  autoUpdater.on('update-downloaded', () => {
    updateDownloaded = true
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: '更新已下载',
      message: '新版本已下载，应用将重启以完成更新',
      buttons: ['立即重启', '稍后'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    }).then(({ response }) => {
      if (response === 0) {
        autoUpdater.quitAndInstall()
      }
    }).catch(() => {})
  })

  autoUpdater.on('error', (err) => {
    console.error('[自动更新] 错误:', err?.message || err)
  })

  ipcMain.handle('check-for-updates', async () => {
    if (!autoUpdater) {
      return { status: 'unavailable', message: '当前为开发模式，不支持自动更新' }
    }
    remindLaterToday = false
    try {
      const result = await autoUpdater.checkForUpdates()
      if (result && result.updateInfo) {
        const currentVersion = app.getVersion()
        const remoteVersion = result.updateInfo.version
        if (remoteVersion && remoteVersion !== currentVersion) {
          return { status: 'available', version: remoteVersion, currentVersion }
        }
        return { status: 'latest', currentVersion }
      }
      return { status: 'latest', currentVersion: app.getVersion() }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { status: 'error', message: msg || '网络连接失败，请稍后重试' }
    }
  })

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {})
  }, 5000)
}

app.whenReady().then(() => {
  setupMenu()
  mainWindow = createMainWindow()
  createTray()
  setupIpc()
  setupAutoUpdater()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow()
    } else {
      if (mainWindow) mainWindow.show()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('open-file', async (event, filePath) => {
  event.preventDefault()
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    if (mainWindow) mainWindow.webContents.send('open-etable-file', { path: filePath, content })
  } catch {
    // 文件读取失败静默处理
  }
})
}
