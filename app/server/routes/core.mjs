// 核心 API 路由（从 server.mjs 原样搬出，行为不变；JSON 写入改为原子写；存档改由 DocStore 承载）。
import { json, readBody, readJson } from '../http-util.mjs';
import { docToArchive } from '../../lib/docs.mjs';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export function registerCore(router, ctx) {
  const { store, library, BRAND, aiCategories, aiComponents, aiTemplates } = ctx;

  router.get('/api/bootstrap', (req, res) => json(res, 200, {
    brand: BRAND, modes: ['wechat', 'xhs'],
    categories: aiCategories, components: aiComponents, templates: aiTemplates,
    chapterIndex: library.chapterIndex, assetCount: store.assets.length,
  }));

  router.get('/api/folders', (req, res) => json(res, 200, { tree: store.folders(), tags: store.tags() }));
  router.get('/api/collections', (req, res) => json(res, 200, { collections: store.collections() }));

  router.get('/api/assets', (req, res, { url }) => {
    const assets = store.list({
      folder: url.searchParams.get('folder') || '',
      tag: url.searchParams.get('tag') || '',
      q: url.searchParams.get('q') || '',
      type: url.searchParams.get('type') || '',
      collection: url.searchParams.get('collection') || '',
    });
    return json(res, 200, { assets });
  });

  router.post('/api/assets', async (req, res) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
      return json(res, 413, { error: '上传文件过大（上限 20MB）' });
    }
    let buf;
    try {
      buf = await readBody(req, MAX_UPLOAD_BYTES);
    } catch (err) {
      if (err?.message === '请求体过大') return json(res, 413, { error: '上传文件过大（上限 20MB）' });
      throw err;
    }
    const request = new Request('http://localhost' + req.url, {
      method: 'POST', headers: req.headers, body: buf,
    });
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') throw new Error('缺少文件');
    const buffer = Buffer.from(await file.arrayBuffer());
    const asset = await store.addUpload({
      name: file.name || '未命名',
      folder: String(form.get('folder') || '上传'),
      tags: String(form.get('tags') || '').split(',').map(s => s.trim()).filter(Boolean),
      buffer,
    });
    return json(res, 200, { asset });
  });

  const ASSET_RE = /^\/api\/assets\/([\w-]+)$/;
  router.patch(ASSET_RE, async (req, res, { params: [id] }) => {
    const a = await store.update(id, await readJson(req));
    return a ? json(res, 200, { asset: a }) : json(res, 404, { error: '素材不存在' });
  });
  router.delete(ASSET_RE, async (req, res, { params: [id] }) => {
    const ok = await store.remove(id);
    return ok ? json(res, 200, { ok: true }) : json(res, 404, { error: '素材不存在' });
  });

  router.get('/api/state', async (req, res) => json(res, 200, await store.getState()));
  router.post('/api/state', async (req, res) => json(res, 200, await store.saveState(await readJson(req))));

  // ---- 文章存档（兼容层）：数据已迁到 data/docs/<id>.json，返回形状与改造前完全相同 ----
  const docs = ctx.docs;
  router.get('/api/archive', async (req, res) => json(res, 200, { archives: (await docs.list()).map(docToArchive) }));
  router.post('/api/archive', async (req, res) => {
    const body = await readJson(req);
    const doc = await docs.create({
      title: String(body.title || '未命名文章').slice(0, 80),
      mode: body.mode === 'xhs' ? 'xhs' : 'wechat',
      themeId: body.templateId || '',
      blocks: Array.isArray(body.blocks) ? body.blocks : [],
      wordCount: Number(body.wordCount) || 0,
    }, { prefix: 'ar' });
    return json(res, 200, { archive: docToArchive(doc) });
  });

  const AR_RE = /^\/api\/archive\/([\w-]+)$/;
  router.get(AR_RE, async (req, res, { params: [id] }) => {
    const doc = await docs.get(id);
    return doc ? json(res, 200, { archive: docToArchive(doc) }) : json(res, 404, { error: '存档不存在' });
  });
  router.delete(AR_RE, async (req, res, { params: [id] }) => {
    const removed = await docs.removeToTrash(id);
    // 原行为：不存在也返回 ok；命中时附带回收站文件名，供「撤销删除」原位恢复
    return json(res, 200, removed ? { ok: true, trashFile: removed.trashFile } : { ok: true });
  });
  router.patch(AR_RE, async (req, res, { params: [id] }) => {
    if (!(await docs.get(id))) return json(res, 404, { error: '存档不存在' });
    const b = await readJson(req);
    const doc = await docs.update(id, b.title ? { title: String(b.title) } : {});
    return json(res, 200, { archive: docToArchive(doc) });
  });
}
