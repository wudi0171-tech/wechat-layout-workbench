// 功能模块静态路由：/features/* 与 /api/features/static/* 映射到 app/features/。
// 只发 .mjs/.js；解码后规范化并校验前缀，阻止目录穿越。
// 注意：当前 server.mjs 只把 /api/* 交给 router，所以浏览器实际使用 /api/features/static/*；
// 冻结设计里的 /features/* 已一并注册，Quick 在 server.mjs 分发后即可直接使用（见 devlog 补丁清单）。
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FEATURES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'features');
const WEB_MIME = { '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}

export async function serveFeatureFile(req, res, { params: [raw] = [] } = {}) {
  let rel;
  try {
    rel = decodeURIComponent(String(raw || ''));
  } catch {
    return send(res, 400, 'bad path');
  }
  if (!rel || rel.includes('\0')) return send(res, 400, 'bad path');

  const abs = path.resolve(FEATURES_DIR, rel);
  if (abs !== FEATURES_DIR && !abs.startsWith(FEATURES_DIR + path.sep)) return send(res, 403, 'forbidden');

  const mime = WEB_MIME[path.extname(abs).toLowerCase()];
  if (!mime) return send(res, 404, 'not found');

  try {
    const stat = await fs.stat(abs);
    if (!stat.isFile()) return send(res, 404, 'not found');
    return send(res, 200, await fs.readFile(abs), mime);
  } catch {
    return send(res, 404, 'not found');
  }
}

export function registerStatic(router) {
  router.get(/^\/api\/features\/static\/(.+)$/, serveFeatureFile);
  router.get(/^\/features\/(.+)$/, serveFeatureFile);
}