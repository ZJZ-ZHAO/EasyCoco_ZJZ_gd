const { app } = require('electron');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { exec, execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { download } = require('./download');

const WINDOWS_URL = 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip';
const LINUX_URL = 'https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip';
const MAC_URL = 'https://dl.google.com/android/repository/commandlinetools-mac-11076708_latest.zip';

const BUILD_TOOLS_VERSION = '33.0.2';
const PLATFORM_VERSION = 'android-33';

function quote(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function run(cmd, args, env) {
  const options = {
    env: { ...process.env, ...env },
    maxBuffer: 20 * 1024 * 1024
  };
  const done = (resolve, reject) => (err, stdout, stderr) =>
    err ? reject(new Error(stderr || stdout || err.message)) : resolve(stdout);

  if (os.platform() === 'win32' && /\.(bat|cmd)$/i.test(cmd)) {
    const command = [quote(cmd), ...args.map(quote)].join(' ');
    return new Promise((resolve, reject) => exec(command, options, done(resolve, reject)));
  }
  return new Promise((resolve, reject) => execFile(cmd, args, options, done(resolve, reject)));
}

async function ensureSDK(jdkHome, onProgress) {
  const root = path.join(app.getPath('userData'), 'toolchain', 'android-sdk');
  const marker = path.join(root, '.ready');
  const buildTools = path.join(root, 'build-tools', BUILD_TOOLS_VERSION);
  if (await fs.pathExists(marker) && await fs.pathExists(buildTools)) return root;

  await fs.ensureDir(root);
  const url = os.platform() === 'win32' ? WINDOWS_URL
    : os.platform() === 'darwin' ? MAC_URL : LINUX_URL;
  const zipPath = path.join(root, 'cmdline.zip');

  onProgress?.(0.1);
  await download(url, zipPath, p => onProgress?.(0.1 + p * 0.4));

  const tmp = path.join(root, '_tmp');
  const latest = path.join(root, 'cmdline-tools', 'latest');
  await fs.remove(tmp);
  await fs.remove(latest);
  new AdmZip(zipPath).extractAllTo(tmp, true);
  await fs.ensureDir(path.join(root, 'cmdline-tools'));
  await fs.move(path.join(tmp, 'cmdline-tools'), latest);
  await fs.remove(tmp);
  await fs.remove(zipPath);

  const sdkmanager = path.join(latest, 'bin',
    os.platform() === 'win32' ? 'sdkmanager.bat' : 'sdkmanager');
  const env = { JAVA_HOME: jdkHome, ANDROID_HOME: root, ANDROID_SDK_ROOT: root };

  const licenses = path.join(root, 'licenses');
  await fs.ensureDir(licenses);
  await fs.writeFile(path.join(licenses, 'android-sdk-license'),
    '\n8933bad161af4178b1185d1a37fbf41ea5269c55\n' +
    'd56f5187479451eabf01fb78af6dfcb131a6481e\n' +
    '24333f8a63b6825ea9c5514f83c2829b004d1fee\n');

  onProgress?.(0.6);
  await run(sdkmanager, ['--sdk_root=' + root, '--licenses'], env).catch(() => {});

  onProgress?.(0.75);
  await run(sdkmanager, [
    '--sdk_root=' + root,
    `platforms;${PLATFORM_VERSION}`,
    `build-tools;${BUILD_TOOLS_VERSION}`
  ], env);

  for (const tool of ['aapt2', 'd8', 'zipalign', 'apksigner']) {
    const candidates = ['', '.exe', '.bat'].map(ext => path.join(buildTools, tool + ext));
    let found = false;
    for (const candidate of candidates) {
      if (await fs.pathExists(candidate)) {
        found = true;
        break;
      }
    }
    if (!found) throw new Error(`缺少工具 ${tool}`);
  }

  await fs.writeFile(marker, 'ok');
  onProgress?.(1);
  return root;
}

module.exports = { ensureSDK, BUILD_TOOLS_VERSION, PLATFORM_VERSION };
