const { app } = require('electron');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { download } = require('./download');

const WINDOWS_URL = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1+2/OpenJDK17U-jdk_x64_windows_hotspot_17.0.21.1_2.zip';
const LINUX_URL = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1+2/OpenJDK17U-jdk_x64_linux_hotspot_17.0.21.1_2.tar.gz';
const MAC_URL = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1+2/OpenJDK17U-jdk_x64_mac_hotspot_17.0.21.1_2.tar.gz';

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 20 * 1024 * 1024 },
      err => err ? reject(err) : resolve());
  });
}

async function ensureJDK(onProgress) {
  const base = path.join(app.getPath('userData'), 'toolchain', 'jdk');
  const marker = path.join(base, '.home');
  if (await fs.pathExists(marker)) {
    const home = (await fs.readFile(marker, 'utf8')).trim();
    if (await fs.pathExists(home)) return home;
    await fs.remove(marker);
  }

  const isWindows = os.platform() === 'win32';
  const isMac = os.platform() === 'darwin';
  const url = isWindows ? WINDOWS_URL : isMac ? MAC_URL : LINUX_URL;
  const archive = path.join(base, isWindows ? 'jdk.zip' : 'jdk.tar.gz');

  await fs.ensureDir(base);
  await download(url, archive, onProgress);

  // 验证 ZIP 文件头，防止代理/拦截器返回 HTML 错误页面
  const archiveBuf = await fs.readFile(archive);
  if (!archiveBuf.subarray(0, 4).equals(Buffer.from('PK\x03\x04'))) {
    const preview = archiveBuf.subarray(0, 200).toString('utf8', 'replace');
    await fs.remove(archive);
    throw new Error(`下载的文件不是有效的 ZIP 压缩包（可能被 HTTPS 拦截器返回 HTML 错误页面）。文件大小：${archiveBuf.length} 字节，内容预览：${preview}`);
  }

  if (isWindows) {
    new AdmZip(archive).extractAllTo(base, true);
  } else {
    await run('tar', ['-xzf', archive, '-C', base]);
  }
  await fs.remove(archive);

  const entries = await fs.readdir(base);
  const jdkDir = entries.find(name =>
    name.startsWith('jdk-') && fs.statSync(path.join(base, name)).isDirectory());
  if (!jdkDir) throw new Error('JDK 解压后未找到目录');

  const jdkHome = path.join(base, jdkDir);
  await fs.writeFile(marker, jdkHome);
  onProgress?.(1);
  return jdkHome;
}

module.exports = { ensureJDK };
