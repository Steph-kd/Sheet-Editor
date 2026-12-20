const fs = require('fs')
const path = require('path')

const PROJECT_DIR = path.resolve(__dirname, '..')
const MAKE_OUT = path.join(PROJECT_DIR, 'out')
const ICON_COPY = path.join(MAKE_OUT, 'etable-icon.ico')

if (!fs.existsSync(MAKE_OUT)) {
  fs.mkdirSync(MAKE_OUT, { recursive: true })
}

const srcIcon = path.join(PROJECT_DIR, 'public', 'icon.ico')
if (fs.existsSync(srcIcon)) {
  fs.copyFileSync(srcIcon, ICON_COPY)
  console.log(`[build] Copied icon to: ${ICON_COPY}`)
}

async function main() {
  console.log(`[build] Running electron-forge make with outDir=${MAKE_OUT}`)
  
  const api = require('@electron-forge/core').api
  
  try {
    const results = await api.make({
      dir: PROJECT_DIR,
      outDir: MAKE_OUT,
      overrideArch: 'x64',
      platform: 'win32',
    })
    console.log(`[build] Build succeeded! Output at: ${MAKE_OUT}`)
    console.log(`[build] Results:`, JSON.stringify(results, null, 2))
  } catch (e) {
    console.error(`[build] Build failed:`, e.message || e)
    process.exit(1)
  }
}

main()
