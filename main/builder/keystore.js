const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 20 * 1024 * 1024 },
      err => err ? reject(err) : resolve());
  });
}

async function ensureKeystore(projectDir, jdkHome) {
  const ksPath = path.join(projectDir, '.keystore');
  const metaPath = path.join(projectDir, '.keystore.json');

  if (await fs.pathExists(ksPath) && await fs.pathExists(metaPath)) {
    return { path: ksPath, ...(await fs.readJson(metaPath)) };
  }
  await fs.remove(ksPath);
  await fs.remove(metaPath);

  const password = crypto.randomBytes(8).toString('hex');
  const alias = 'coco';
  const keytool = path.join(jdkHome, 'bin',
    process.platform === 'win32' ? 'keytool.exe' : 'keytool');

  await run(keytool, [
    '-genkeypair', '-v',
    '-keystore', ksPath, '-alias', alias,
    '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
    '-storepass', password, '-keypass', password,
    '-dname', 'CN=CoCo, OU=App, O=CoCo, L=CN, ST=CN, C=CN'
  ]);

  await fs.writeJson(metaPath, { password, alias });
  return { path: ksPath, password, alias };
}

module.exports = { ensureKeystore };
