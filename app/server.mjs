import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './lib/store.mjs';
import { DocStore } from './lib/docs.mjs';
import { buildLibrary, BRAND } from './lib/seed.mjs';
import { aiComponents, categories as aiCategories, templates as aiTemplates } from './lib/ai-library.mjs';
import { writeJsonAtomic } from './lib/fsutil.mjs';
import { createRouter } from './server/router.mjs';
import { json, readJson, readBody } from './server/http-util.mjs';
import { registerCore } from './server/routes/core.mjs';
import { registerDocs } from './server/routes/docs.mjs';
import { serveMedia, serveStatic } from './server/routes/files.mjs';
import { register as registerFeatures } from './server/routes/features/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
// DATA_DIR / PORT 可由环境变量覆盖（测试隔离用：PORT=0 随机端口、DATA_DIR 指向临时目录）
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SHARED_DIR = path.join(__dirname, 'shared'); // 同构引擎，前端经 /shared/* 加载
const PORT = Number(process.env.PORT || 5230); // 与原行为一致；PORT=0 时由系统分配随机端口
const HOST = process.env.HOST || '127.0.0.1'; // 默认只监听本机；局域网只读预览走 preview-server.mjs --lan

const store = await new Store(ROOT, DATA_DIR).init();
const library = buildLibrary(store.assets);
const docs = await new DocStore(DATA_DIR).init();
if (docs.migration.migrated) {
  console.log(`[文档迁移] archives.json → data/docs/：新迁 ${docs.migration.migrated} 篇（共 ${docs.migration.total} 篇，archives.json 保留未动）`);
}

const router = createRouter();
const ctx = { store, docs, library, BRAND, aiCategories, aiComponents, aiTemplates, dataDir: DATA_DIR, root: ROOT, json, readJson, readBody, writeJsonAtomic };
registerCore(router, ctx);
registerDocs(router, ctx);
registerFeatures(router, ctx); // 核心路由优先；功能路由只能新增，不能覆盖

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p.startsWith('/api/')) {
      const hit = router.match(req.method, p);
      if (hit) return await hit.handler(req, res, { url, params: hit.params, ctx });
      return json(res, 404, { error: '未知接口' });
    }
    // /features/* 交给功能路由（只读静态，见 server/routes/features/static.mjs）；未命中继续走静态
    if (p.startsWith('/features/')) {
      const hit = router.match(req.method, p);
      if (hit) return await hit.handler(req, res, { url, params: hit.params, ctx });
    }
    if (p.startsWith('/media/')) return await serveMedia(req, res, p, store);
    if (p.startsWith('/shared/')) return await serveStatic(req, res, p.slice('/shared'.length), SHARED_DIR);
    return await serveStatic(req, res, p, PUBLIC_DIR);
  } catch (err) {
    json(res, 500, { error: String(err && err.message || err) });
  }
});

const onListen = () => {
  const address = server.address();
  const port = address.port;
  console.log(`[排版工作台] http://localhost:${port}  ·  素材 ${store.assets.length} 项  ·  组件 ${library.components.length} 个  ·  模板 ${library.templates.length} 套`);
  console.log(`[监听地址] ${address.address}:${port}`);
};
server.listen(PORT, HOST, onListen);
