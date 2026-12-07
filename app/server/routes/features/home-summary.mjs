// 首页轻量数据源：GET /api/features/home-summary?limit=7
// 只读取最近 N 篇文稿的元信息与前 6 块，不加载 archives.json 兼容层，不返回完整正文。
// 排序以文稿 updatedAt 为准；先按文件 mtime 粗筛，避免为排序读全部正文。
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { json as defaultJson } from '../../http-util.mjs';

const ID_RE = /^[\w-]{1,64}$/;
const validId = (name) => ID_RE.test(name) && !name.startsWith('_');
const MAX_BLOCKS = 6;

function summarize(doc, name) {
  const blocks = Array.isArray(doc.blocks) ? doc.blocks : [];
  return {
    id: doc.id || name,
    title: typeof doc.title === 'string' ? doc.title : '未命名文章',
    mode: doc.mode === 'xhs' ? 'xhs' : 'wechat',
    themeId: typeof doc.themeId === 'string' ? doc.themeId : '',
    wordCount: Number(doc.wordCount) || 0,
    blockCount: blocks.length,
    createdAt: Number(doc.createdAt) || 0,
    updatedAt: Number(doc.updatedAt) || 0,
    previewBlocks: blocks.slice(0, MAX_BLOCKS).map((b) => ({
      uid: typeof b?.uid === 'string' ? b.uid : '',
      componentId: typeof b?.componentId === 'string' ? b.componentId : '',
      params: b?.params && typeof b.params === 'object' ? b.params : {},
    })).filter((b) => b.componentId),
  };
}

export function registerHomeSummary(router, ctx = {}) {
  const send = ctx.json || defaultJson;

  router.get('/api/features/home-summary', async (req, res, { url }) => {
    const dataDir = ctx.dataDir;
    if (!dataDir) return send(res, 500, { error: '数据目录未配置' });
    const rawLimit = Number(url?.searchParams?.get('limit'));
    const limit = Math.min(20, Math.max(1, Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 7));

    const docsDir = path.join(dataDir, 'docs');
    let names = [];
    try {
      names = (await fs.readdir(docsDir)).filter((n) => n.endsWith('.json') && validId(n.slice(0, -5)));
    } catch {
      return send(res, 200, { total: 0, docs: [] });
    }

    const total = names.length;
    const stamped = [];
    for (const name of names) {
      try {
        const stat = await fs.stat(path.join(docsDir, name));
        stamped.push({ name, mtime: stat.mtimeMs });
      } catch {
        // 文件在遍历期间被删除：忽略
      }
    }
    // mtime 与 updatedAt 同步写入，粗筛最近的 4×limit 个文件即可覆盖排序
    stamped.sort((a, b) => b.mtime - a.mtime);
    const candidates = stamped.slice(0, Math.max(limit * 4, limit));

    const docs = [];
    for (const { name } of candidates) {
      try {
        const doc = JSON.parse(await fs.readFile(path.join(docsDir, name), 'utf8'));
        if (doc && typeof doc === 'object') docs.push(summarize(doc, name.slice(0, -5)));
      } catch {
        // 坏文件不阻塞首页
      }
    }
    docs.sort((a, b) => (b.updatedAt - a.updatedAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return send(res, 200, { total, docs: docs.slice(0, limit) });
  });
}