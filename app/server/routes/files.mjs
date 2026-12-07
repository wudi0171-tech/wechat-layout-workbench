// /media/* 与前端静态文件（从 server.mjs 原样搬出，行为不变）。
import { promises as fs, createReadStream } from 'node:fs';
import path from 'node:path';

export async function serveMedia(req, res, p, store) {
  const id = p.slice('/media/'.length).split('?')[0];
  const m = store.resolveMedia(id);
  if (!m) { res.writeHead(404); return res.end('not found'); }
  try {
    const stat = await fs.stat(m.abs);
    const range = req.headers.range;
    const match = range && range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? parseInt(match[1]) : 0;
      const end = match[2] ? parseInt(match[2]) : stat.size - 1;
      if (start < stat.size && end < stat.size && start <= end) {
        res.writeHead(206, {
          'content-type': m.mime, 'content-length': end - start + 1,
          'content-range': `bytes ${start}-${end}/${stat.size}`, 'cache-control': 'public, max-age=86400',
        });
        createReadStream(m.abs, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, {
      'content-type': m.mime, 'content-length': stat.size,
      'cache-control': 'public, max-age=86400', 'accept-ranges': 'bytes',
    });
    createReadStream(m.abs).pipe(res);
  } catch { res.writeHead(404); res.end('not found'); }
}

const WEB_MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

export async function serveStatic(req, res, p, publicDir) {
  let file = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
  if (file === '' || file.endsWith('/')) file += 'index.html';
  const abs = path.normalize(path.join(publicDir, file));
  if (!abs.startsWith(publicDir)) { res.writeHead(403); return res.end('forbidden'); }
  try {
    const stat = await fs.stat(abs);
    if (stat.isDirectory()) throw new Error('dir');
    res.writeHead(200, { 'content-type': WEB_MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(abs).pipe(res);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404');
  }
}
