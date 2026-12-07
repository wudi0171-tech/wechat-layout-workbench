#!/usr/bin/env node
// D2 局域网只读预览：独立实例，不碰主服务的监听与写接口。
// 只暴露 /preview/:docId?t=<token> 与「该文档引用到的素材」/media/:id?d=<docId>&t=<token>。
// token 每次启动随机生成；停止进程即吊销，重启生成新 token。
// 二维码：纯文本 URL 输出，不引入第三方库。
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Store } from './lib/store.mjs';
import { DocStore } from './lib/docs.mjs';
import { buildLibrary } from './lib/seed.mjs';
import { aiComponents } from './lib/ai-library.mjs';
import { renderArticleHtml } from './shared/engine.mjs';
import { serveMedia } from './server/routes/files.mjs';

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(APP_DIR, '..');

const USAGE = `用法：node app/preview-server.mjs [--lan] [--port <n>] [--data-dir <dir>]
  --lan           监听 0.0.0.0，允许局域网手机访问（默认仅 127.0.0.1）
  --port <n>      端口，默认 5241；0 = 随机端口
  --data-dir <dir> 数据目录，默认 env DATA_DIR 或 app/data
只读边界：不提供任何写接口；微信客户端内的暗黑反色仍需在草稿预览中查看。`;

function parseArgs(argv) {
  const args = {
    lan: false,
    port: Number(process.env.PORT || 5241),
    dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(APP_DIR, 'data'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--lan') args.lan = true;
    else if (token === '--port') {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < 0 || value > 65535) throw new Error('--port 需要 0-65535 的整数');
      args.port = value;
    } else if (token === '--data-dir') {
      const value = argv[++i];
      if (!value) throw new Error('--data-dir 缺少路径');
      args.dataDir = path.resolve(value);
    } else if (token === '--help' || token === '-h') {
      console.log(USAGE);
      process.exit(0);
    } else {
      throw new Error(`未知参数 ${token}\n${USAGE}`);
    }
  }
  return args;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function lanIPv4() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal) out.push(item.address);
    }
  }
  return out;
}

function previewPage(doc, body) {
  const title = escapeHtml(doc.title || '未命名文章');
  return `<!doctype html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex" />
<title>${title} · 只读预览</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#e9e6dd;color:#30332e;font:14px/1.6 -apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif}
.pv-bar{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:12px;padding:10px 16px;background:rgba(250,248,242,.92);border-bottom:1px solid #d8d2c4}
.pv-bar h1{margin:0;font-size:14px;font-weight:700;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pv-bar .pv-meta{font-size:12px;color:#8a8e84;white-space:nowrap}
.pv-bar button{border:1px solid #d8d2c4;background:#fff;color:#30332e;border-radius:8px;padding:5px 10px;font:inherit;cursor:pointer}
.pv-wrap{padding:18px 12px 48px}
.phone{width:375px;max-width:100%;margin:0 auto;background:#fff;box-shadow:0 10px 36px rgba(30,26,18,.16);border-radius:8px;overflow:hidden}
.pv-note{width:375px;max-width:100%;margin:12px auto 0;font-size:12px;color:#8a8e84;line-height:1.6}
html[data-theme="dark"] body{background:#0f1012;color:#e8e6e0}
html[data-theme="dark"] .pv-bar{background:rgba(24,24,26,.92);border-color:#333;color:#e8e6e0}
html[data-theme="dark"] .pv-bar button{background:#1b1b1e;border-color:#3a3a3f;color:#e8e6e0}
html[data-theme="dark"] .phone{filter:invert(1) hue-rotate(180deg);box-shadow:0 10px 36px rgba(0,0,0,.5)}
html[data-theme="dark"] .phone img,html[data-theme="dark"] .phone svg{filter:invert(1) hue-rotate(180deg)}
</style>
</head>
<body>
<header class="pv-bar"><h1>${title}</h1><span class="pv-meta">只读预览 · 375px · ${doc.mode === 'xhs' ? '小红书' : '公众号'}</span><button id="pv-theme" type="button">暗黑模拟</button></header>
<div class="pv-wrap"><main class="phone">${body}</main>
<p class="pv-note">仅用于真机排版与尺寸核对；微信客户端内的暗黑反色仍需在草稿预览中查看。</p></div>
<script>
(function(){var b=document.getElementById('pv-theme');b.addEventListener('click',function(){var r=document.documentElement;var dark=r.getAttribute('data-theme')==='dark';r.setAttribute('data-theme',dark?'light':'dark');b.textContent=dark?'暗黑模拟':'浅色预览';});})();
</script>
</body></html>`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const store = await new Store(ROOT, args.dataDir).init();
  const docs = new DocStore(args.dataDir); // 只读：不 init，避免迁移与写回收站
  const componentsById = new Map(aiComponents.map((c) => [c.id, c]));
  const assetsById = new Map(store.assets.map((a) => [a.id, a]));
  const library = buildLibrary(store.assets);
  const token = crypto.randomBytes(16).toString('hex');
  const docAssets = new Map();
  const host = args.lan ? '0.0.0.0' : '127.0.0.1';

  const tokenOk = (given) => {
    if (typeof given !== 'string' || given.length !== token.length) return false;
    return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token));
  };
  const send = (res, status, body, type = 'text/plain; charset=utf-8') => {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!tokenOk(url.searchParams.get('t') || '')) return send(res, 403, 'forbidden: token 无效');

      if (url.pathname.startsWith('/media/')) {
        const id = url.pathname.slice('/media/'.length);
        const docId = url.searchParams.get('d') || '';
        if (!docAssets.get(docId)?.has(id)) return send(res, 404, 'not found');
        return await serveMedia(req, res, url.pathname, store);
      }

      const preview = /^\/preview\/([\w-]+)$/.exec(url.pathname);
      if (preview) {
        const doc = await docs.get(preview[1]);
        if (!doc) return send(res, 404, 'document not found');
        const html = renderArticleHtml(doc.blocks, componentsById, {
          mode: doc.mode, forExport: true, assetsById, chapterIndex: library.chapterIndex,
        });
        docAssets.set(doc.id, new Set([...html.matchAll(/\/media\/([\w-]+)/g)].map((m) => m[1])));
        const body = html.replace(/\/media\/([\w-]+)/g, (match, id) => `/media/${id}?d=${encodeURIComponent(doc.id)}&t=${token}`);
        return send(res, 200, previewPage(doc, body), 'text/html; charset=utf-8');
      }

      return send(res, 404, 'not found');
    } catch (err) {
      return send(res, 500, '预览失败：' + (err && err.message ? err.message : String(err)));
    }
  });

  server.listen(args.port, host, async () => {
    const port = server.address().port;
    console.log(`[局域网预览] http://${host}:${port}  ${args.lan ? '（监听 0.0.0.0，局域网可访问）' : '（仅本机；局域网请加 --lan）'}`);
    console.log(`[局域网预览] token: ${token}  ·  停止进程即吊销，重启生成新 token`);
    const list = await docs.list();
    if (!list.length) {
      console.log('[局域网预览] 还没有文档：先在工作台保存一篇，再打开 /preview/<docId>?t=<token>');
    } else {
      console.log(`[局域网预览] 文档 ${list.length} 篇：` + list.slice(0, 10).map((d) => `${d.id} ${d.title}`).join(' / '));
      console.log(`[局域网预览] 打开：http://${host}:${port}/preview/${list[0].id}?t=${token}`);
    }
    if (args.lan) {
      const ips = lanIPv4();
      for (const ip of ips) console.log(`[局域网预览] 手机访问：http://${ip}:${port}/preview/<docId>?t=${token}`);
      console.log(`[局域网预览] 二维码未启用（纯文本 URL）。`);
      console.log('[局域网预览] Windows 防火墙放行（管理员 PowerShell）：');
      console.log(`  netsh advfirewall firewall add rule name="排版预览 ${port}" dir=in action=allow protocol=TCP localport=${port}`);
      console.log(`  撤销：netsh advfirewall firewall delete rule name="排版预览 ${port}"`);
    }
    console.log('[局域网预览] 边界：只解决真机排版与尺寸核对；微信客户端内的暗黑反色仍需在草稿预览中查看。');
  });

  process.on('SIGINT', () => server.close(() => process.exit(0)));
}

main().catch((err) => {
  console.error(err && err.message ? err.message : err);
  process.exitCode = 1;
});