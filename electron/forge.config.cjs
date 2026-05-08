const path = require('path')
const fs = require('fs')
const { MakerBase } = require('@electron-forge/maker-base')

const iconPath = path.resolve(__dirname, '../public/icon.ico')

function generateAppUpdateYml(dir) {
  const pkg = require(path.resolve(__dirname, '../package.json'))
  const ymlContent = `provider: generic
url: https://github.com/Steph-kd/Sheet-Editor/releases/download/latest
version: ${pkg.version}
`
  const resourcesDir = path.join(dir, 'resources')
  if (!fs.existsSync(resourcesDir)) {
    fs.mkdirSync(resourcesDir, { recursive: true })
  }
  fs.writeFileSync(path.join(resourcesDir, 'app-update.yml'), ymlContent, 'utf8')
}

class NsisMaker extends MakerBase {
  get name() {
    return 'nsis'
  }

  get defaultPlatforms() {
    return ['win32']
  }

  isSupportedOnCurrentPlatform() {
    return true
  }

  async make({ dir, makeDir, targetArch }) {
    generateAppUpdateYml(dir)

    const { build } = require('app-builder-lib')

    const result = await build({
      prepackaged: dir,
      config: {
        directories: {
          output: makeDir,
        },
        appId: 'com.steph.easysheet',
        productName: '简易表格',
        executableName: 'etable',
        publish: {
          provider: 'generic',
          url: 'https://github.com/Steph-kd/Sheet-Editor/releases/download/latest',
        },
        win: {
          icon: iconPath,
        },
        nsis: {
          oneClick: false,
          allowToChangeInstallationDirectory: true,
          createDesktopShortcut: true,
          createStartMenuShortcut: true,
          shortcutName: '简易表格',
          uninstallDisplayName: '简易表格',
          installerIcon: iconPath,
          uninstallerIcon: iconPath,
          perMachine: true,
          deleteAppDataOnUninstall: false,
          artifactName: '简易表格-Setup.${ext}',
        },
      },
      win: [`nsis:${targetArch}`],
    })

    return result
  }
}

const config = {
  packagerConfig: {
    name: 'etable',
    executableName: 'etable',
    icon: iconPath.replace(/\.ico$/, ''),
    appBundleId: 'com.etable.editor',
    appCategoryType: 'public.app-category.productivity',
    asar: true,
    extraResource: [],
    win32metadata: {
      CompanyName: 'Steph',
      FileDescription: '在线编辑表格',
      OriginalFilename: 'etable.exe',
      ProductName: '简易表格',
      InternalName: 'etable',
    },
  },
  makers: [
    new NsisMaker({}, ['win32']),
  ],
  plugins: [],
}

module.exports = config
