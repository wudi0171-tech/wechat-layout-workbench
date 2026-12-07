// 回收站接口（data/docs/.trash/）：
//   GET    /api/features/trash              列出可恢复的文稿文件
//   POST   /api/features/trash/:file/restore 恢复到 data/docs/<id>.json
//   DELETE /api/features/trash/:file        永久删除
// 安全：:file 必须完全等于 path.basename，且只接受 [a-zA-Z0-9._-]+.json；非法一律 400。
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { json as defaultJson } from '../../http-util.mjs';

const FILE_RE = /^[a-zA-Z0-9._-]+\.json$/;
const ID_RE = /^[\w-]{1,64}$/;

function safeName(raw) {
  let name;
  try {
    name = decodeURIComponent(String(raw || ''));
  } catch {
    return null;
  }
  if (!name || name.includes('\0')) return null;
  if (path.basename(name) !== name) return null;
  if (!FILE_RE.test(name)) return null;
  return name;
}

// 删除时文件名格式为 <id>.<时间戳>.json
function docIdFromTrashFile(name) {
  const m = name.match(/^(.+)\.\d+\.json$/);
  if (!m || !ID_RE.test(m[1]) || m[1].startsWith('_')) return null;
  return m[1];
}

function summaryOf(file, doc, stat) {
  return {
    file,
    id: doc?.id || docIdFromTrashFile(file) || '',
    title: typeof doc?.title === 'string' ? doc.title : '未命名文章',
    mode: doc?.mode === 'xhs' ? 'xhs' : 'wechat',
    wordCount: Number(doc?.wordCount) || 0,
    blockCount: Array.isArray(doc?.blocks) ? doc.blocks.length : 0,
    deletedAt: stat?.mtimeMs || 0,
    size: stat?.size || 0,
  };
}

export function registerTrash(router, ctx = {}) {
  const send = ctx.json || defaultJson;
  const trashDirOf = () => (ctx.dataDir ? path.join(ctx.dataDir, 'docs', '.trash') : '');
  const docsDirOf = () => (ctx.dataDir ? path.join(ctx.dataDir, 'docs') : '');

  router.get('/api/features/trash', async (req, res) => {
    if (!ctx.dataDir) return send(res, 500, { error: '数据目录未配置' });
    const dir = trashDirOf();
    let names = [];
    try {
      names = (await fs.readdir(dir)).filter((n) => FILE_RE.test(n));
    } catch {
      return send(res, 200, { files: [] });
    }
    const files = [];
    for (const name of names) {
      try {
        const abs = path.join(dir, name);
        const [stat, raw] = await Promise.all([fs.stat(abs), fs.readFile(abs, 'utf8')]);
        if (!stat.isFile()) continue;
        let doc = null;
        try { doc = JSON.parse(raw); } catch { doc = null; }
        files.push(summaryOf(name, doc, stat));
      } catch {
        // 读不到的条目跳过，不阻塞列表
      }
    }
    files.sort((a, b) => b.deletedAt - a.deletedAt);
    return send(res, 200, { files });
  });

  router.post(/^\/api\/features\/trash\/([^/]+)\/restore$/, async (req, res, { params: [raw] }) => {
    if (!ctx.dataDir) return send(res, 500, { error: '数据目录未配置' });
    const name = safeName(raw);
    if (!name) return send(res, 400, { error: '非法文件名' });
    const id = docIdFromTrashFile(name);
    if (!id) return send(res, 400, { error: '非法回收站文件' });

    const src = path.join(trashDirOf(), name);
    const dest = path.join(docsDirOf(), `${id}.json`);
    try {
      await fs.access(dest);
      return send(res, 409, { error: '同名文稿已存在，未恢复' });
    } catch {
      // 目标不存在才恢复
    }
    try {
      await fs.rename(src, dest);
    } catch {
      return send(res, 404, { error: '回收站文件不存在' });
    }
    try {
      const doc = JSON.parse(await fs.readFile(dest, 'utf8'));
      return send(res, 200, { ok: true, doc: summaryOf(name, doc, null) });
    } catch {
      return send(res, 200, { ok: true });
    }
  });

  router.delete(/^\/api\/features\/trash\/([^/]+)$/, async (req, res, { params: [raw] }) => {
    if (!ctx.dataDir) return send(res, 500, { error: '数据目录未配置' });
    const name = safeName(raw);
    if (!name) return send(res, 400, { error: '非法文件名' });
    try {
      await fs.unlink(path.join(trashDirOf(), name));
      return send(res, 200, { ok: true });
    } catch (e) {
      if (e?.code === 'ENOENT') return send(res, 404, { error: '回收站文件不存在' });
      return send(res, 500, { error: String(e?.message || e) });
    }
  });
}