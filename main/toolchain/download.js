const https = require('https');
const fs = require('fs-extra');
const path = require('path');

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

async function download(url, dest, onProgress, redirects = 0) {
  await fs.ensureDir(path.dirname(dest));

  return new Promise((resolve, reject) => {
    const request = target => {
      const parsedUrl = new URL(target);
      const opts = {
        ...parsedUrl,
        family: 4, // 强制使用 IPv4，避免 ::1:443 连接被拒绝
        rejectUnauthorized: false // 跳过 TLS 证书验证，避免本地代理/域名干扰
      };
      const req = https.get(opts, res => {
        if (REDIRECT_CODES.has(res.statusCode) && res.headers.location) {
          res.resume();
          if (redirects >= 5) {
            reject(new Error(`下载重定向次数过多: ${url}`));
            return;
          }
          const next = new URL(res.headers.location, target).toString();
          download(next, dest, onProgress, redirects + 1).then(resolve, reject);
          return;
        }

        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`下载失败 HTTP ${res.statusCode}: ${target}`));
          return;
        }

        const total = Number.parseInt(res.headers['content-length'] || '0', 10);
        let received = 0;
        const file = fs.createWriteStream(dest);

        const fail = err => {
          file.destroy();
          res.destroy();
          fs.remove(dest).then(() => reject(err), () => reject(err));
        };

        file.on('error', fail);
        res.on('error', fail);
        res.on('data', chunk => {
          received += chunk.length;
          if (!file.write(chunk)) res.pause();
          if (total) onProgress?.(Math.min(received / total, 1));
        });
        file.on('drain', () => res.resume());
        res.on('end', () => file.end(() => resolve(dest)));
      });

      req.on('error', err => {
        fs.remove(dest).then(() => reject(err), () => reject(err));
      });
    };

    request(url);
  });
}

module.exports = { download };
