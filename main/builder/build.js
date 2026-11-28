const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { exec, execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { ensureKeystore } = require('./keystore');
const { BUILD_TOOLS_VERSION, PLATFORM_VERSION } = require('../toolchain/sdk');

function quote(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function run(cmd, args, env) {
  const options = {
    env: { ...process.env, ...env },
    maxBuffer: 20 * 1024 * 1024
  };
  const done = (resolve, reject) => (err, stdout, stderr) =>
    err ? reject(new Error(`${cmd}\n${stderr || ''}\n${stdout || ''}`)) : resolve(stdout);

  if (process.platform === 'win32' && /\.(bat|cmd)$/i.test(cmd)) {
    const command = [quote(cmd), ...args.map(quote)].join(' ');
    return new Promise((resolve, reject) => exec(command, options, done(resolve, reject)));
  }
  return new Promise((resolve, reject) => execFile(cmd, args, options, done(resolve, reject)));
}

async function listFiles(dir, ext) {
  const out = [];
  async function walk(current) {
    for (const entry of await fs.readdir(current)) {
      const p = path.join(current, entry);
      const stat = await fs.stat(p);
      if (stat.isDirectory()) await walk(p);
      else if (p.endsWith(ext)) out.push(p);
    }
  }
  await walk(dir);
  return out;
}

async function buildApk({ javaCode, xmlLayout, projectName, userData, jdkHome, sdkHome, log }) {
  const work = path.join(os.tmpdir(), 'coco-build-' + Date.now() + '-' + process.pid);
  await fs.ensureDir(work);

  const bt = path.join(sdkHome, 'build-tools', BUILD_TOOLS_VERSION);
  const androidJar = path.join(sdkHome, 'platforms', PLATFORM_VERSION, 'android.jar');
  const env = { JAVA_HOME: jdkHome };
  const batTools = new Set(['d8', 'apksigner']);
  const exe = name => path.join(bt, process.platform === 'win32'
    ? name + (batTools.has(name) ? '.bat' : '.exe') : name);

  try {
    const tpl = path.join(__dirname, '../../templates');
    await fs.copy(path.join(tpl, 'res'), path.join(work, 'res'));
    await fs.copy(path.join(tpl, 'AndroidManifest.xml'), path.join(work, 'AndroidManifest.xml'));
    log?.('模板已复制');

    // 2. 写入布局 XML（优先使用 UI 设计器生成的布局，否则保留模板）
    const layoutDir = path.join(work, 'res', 'layout');
    await fs.ensureDir(layoutDir);
    const layoutXml = xmlLayout || await fs.readFile(path.join(tpl, 'res', 'layout', 'main.xml'), 'utf8');
    await fs.writeFile(path.join(layoutDir, 'main.xml'), layoutXml, 'utf8');
    log?.('布局 XML 已写入');

    const pkgDir = path.join(work, 'src', 'com', 'coco', 'generated');
    await fs.ensureDir(pkgDir);
    await fs.writeFile(path.join(pkgDir, 'MainActivity.java'), javaCode, 'utf8');
    log?.('Java 源码已写入');

    const flat = path.join(work, 'flat');
    await fs.ensureDir(flat);
    await run(exe('aapt2'), ['compile', '--dir', path.join(work, 'res'), '-o', flat], env);
    log?.('aapt2 compile 完成');

    const genDir = path.join(work, 'gen');
    const resApk = path.join(work, 'resources.apk');
    await fs.ensureDir(genDir);
    const flats = await listFiles(flat, '.flat');
    await run(exe('aapt2'), [
      'link', '-o', resApk,
      '-I', androidJar,
      '--manifest', path.join(work, 'AndroidManifest.xml'),
      '--java', genDir,
      '--auto-add-overlay',
      ...flats
    ], env);
    log?.('aapt2 link 完成');

    const classes = path.join(work, 'classes');
    await fs.ensureDir(classes);
    const javaFiles = [
      ...(await listFiles(path.join(work, 'src'), '.java')),
      ...(await listFiles(genDir, '.java'))
    ];
    const javac = path.join(jdkHome, 'bin', process.platform === 'win32' ? 'javac.exe' : 'javac');
    await run(javac, [
      '-source', '8', '-target', '8',
      '-encoding', 'UTF-8',
      '-classpath', androidJar,
      '-d', classes,
      ...javaFiles
    ], env);
    log?.('javac 完成');

    const dexDir = path.join(work, 'dex');
    await fs.ensureDir(dexDir);
    const classFiles = await listFiles(classes, '.class');
    await run(exe('d8'), [
      '--lib', androidJar,
      '--min-api', '21',
      '--output', dexDir,
      ...classFiles
    ], env);
    log?.('d8 完成');

    const unsigned = path.join(work, 'unsigned.apk');
    await fs.copy(resApk, unsigned);
    const zip = new AdmZip(await fs.readFile(unsigned));
    zip.addFile('classes.dex', await fs.readFile(path.join(dexDir, 'classes.dex')));
    await fs.writeFile(unsigned, zip.toBuffer());
    log?.('APK 组装完成');

    const aligned = path.join(work, 'aligned.apk');
    await run(exe('zipalign'), ['-f', '4', unsigned, aligned], env);
    log?.('zipalign 完成');

    let safeName = path.basename(String(projectName || 'MyApp'))
      .replace(/[^a-zA-Z0-9_.-]/g, '_');
    if (!safeName || safeName === '.' || safeName === '..') safeName = 'MyApp';
    const projectDir = path.join(userData, 'projects', safeName);
    await fs.ensureDir(projectDir);
    const ks = await ensureKeystore(projectDir, jdkHome);
    const finalApk = path.join(projectDir, `${safeName}.apk`);
    await run(exe('apksigner'), [
      'sign',
      '--ks', ks.path,
      '--ks-pass', `pass:${ks.password}`,
      '--ks-key-alias', ks.alias,
      '--key-pass', `pass:${ks.password}`,
      '--v1-signing-enabled', 'true',
      '--v2-signing-enabled', 'true',
      '--out', finalApk,
      aligned
    ], env);
    log?.('apksigner 完成：' + finalApk);

    return finalApk;
  } finally {
    await fs.remove(work).catch(() => {});
  }
}

module.exports = { buildApk };
