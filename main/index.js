const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const { ensureJDK } = require('./toolchain/jdk');
const { ensureSDK } = require('./toolchain/sdk');
const { buildApk } = require('./builder/build');

let win = null;
let toolchain = null;
let currentDesignPath = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle('toolchain:ensure', async () => {
  if (toolchain) return toolchain;
  const send = (stage, p) => win.webContents.send('toolchain:progress', { stage, p });
  const jdkHome = await ensureJDK(p => send('jdk', p));
  const sdkHome = await ensureSDK(jdkHome, p => send('sdk', p));
  toolchain = { jdkHome, sdkHome };
  return toolchain;
});

ipcMain.handle('toolchain:setPaths', async (_, jdkHome, sdkHome) => {
  if (!jdkHome || !sdkHome) throw new Error('JDK 路径和 SDK 路径均不能为空');
  // 验证 JDK 路径
  const javac = path.join(jdkHome, 'bin', process.platform === 'win32' ? 'javac.exe' : 'javac');
  if (!(await fs.pathExists(javac))) throw new Error(`JDK 路径无效，未找到 javac: ${javac}`);
  // 验证 SDK 路径：在多个常见位置查找 sdkmanager
  const isWin = process.platform === 'win32';
  const sdkCandidatePaths = [
    path.join(sdkHome, 'cmdline-tools', 'latest', 'bin', isWin ? 'sdkmanager.bat' : 'sdkmanager'),
    path.join(sdkHome, 'cmdline-tools', 'cmdline-tools', 'latest', 'bin', isWin ? 'sdkmanager.bat' : 'sdkmanager'),
    path.join(sdkHome, 'cmdline-tools', 'bin', isWin ? 'sdkmanager.bat' : 'sdkmanager'),
    path.join(sdkHome, 'bin', isWin ? 'sdkmanager.bat' : 'sdkmanager'),
    path.join(sdkHome, 'tools', 'bin', isWin ? 'sdkmanager.bat' : 'sdkmanager')
  ];
  let foundSdkmanager = null;
  for (const candidate of sdkCandidatePaths) {
    if (await fs.pathExists(candidate)) { foundSdkmanager = candidate; break; }
  }
  if (!foundSdkmanager) throw new Error(`SDK 路径无效，未找到 sdkmanager，已尝试：${sdkCandidatePaths.join(', ')}`);
  toolchain = { jdkHome, sdkHome };
  return toolchain;
});

ipcMain.handle('toolchain:selectJdk', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '选择 JDK 安装目录',
    defaultPath: app.getPath('userData'),
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('toolchain:selectSdk', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '选择 Android SDK 目录',
    defaultPath: app.getPath('userData'),
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('project:build', async (_, { javaCode, xmlLayout, projectName }) => {
  if (!toolchain) throw new Error('请先安装工具链');
  const apkPath = await buildApk({
    javaCode,
    xmlLayout,
    projectName: projectName || 'MyApp',
    userData: app.getPath('userData'),
    jdkHome: toolchain.jdkHome,
    sdkHome: toolchain.sdkHome,
    log: msg => win.webContents.send('build:log', msg)
  });
  return apkPath;
});

ipcMain.handle('project:saveDesign', async (_, { widgets, filePath }) => {
  const target = filePath || currentDesignPath;
  if (!target) {
    const result = await dialog.showSaveDialog(win, {
      title: '保存 UI 设计',
      defaultPath: path.join(app.getPath('userData'), 'design.json'),
      filters: [{ name: 'JSON 设计文件', extensions: ['json'] }]
    });
    if (result.canceled) return null;
    currentDesignPath = result.filePath;
    await fs.writeJson(currentDesignPath, widgets, { spaces: 2 });
    return currentDesignPath;
  }
  currentDesignPath = target;
  await fs.writeJson(currentDesignPath, widgets, { spaces: 2 });
  return currentDesignPath;
});

ipcMain.handle('project:loadDesign', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '打开 UI 设计',
    defaultPath: app.getPath('userData'),
    filters: [{ name: 'JSON 设计文件', extensions: ['json'] }]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];
  const widgets = await fs.readJson(filePath);
  currentDesignPath = filePath;
  return { widgets, filePath };
});

ipcMain.handle('project:selectImage', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '选择图片',
    defaultPath: app.getPath('userData'),
    filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
    properties: ['openFile']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});
