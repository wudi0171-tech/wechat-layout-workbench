// A5 文档 API：/api/docs（每篇一个文件，见 lib/docs.mjs）。
// GET    /api/docs          → { docs: [摘要] }（按创建时间倒序，不含 blocks）
// GET    /api/docs?preview=6 → 摘要额外附带前 6 块 previewBlocks
// POST   /api/docs          → { doc }
// GET    /api/docs/:id      → { doc } | 404
// PATCH  /api/docs/:id      → { doc } | 404（只更新传入字段：title/mode/themeId/layout/blocks/source/wordCount）
// DELETE /api/docs/:id      → { ok: true, trashFile } | 404（移入 data/docs/.trash，可恢复）
import { json, readJson } from '../http-util.mjs';

const summary = (d) => ({
  id: d.id, title: d.title, mode: d.mode, themeId: d.themeId, wordCount: d.wordCount,
  blockCount: Array.isArray(d.blocks) ? d.blocks.length : 0, createdAt: d.createdAt, updatedAt: d.updatedAt,
});

export function registerDocs(router, ctx) {
  const { docs } = ctx;
  router.get('/api/docs', async (req, res, { url }) => {
    const requested = Number(url.searchParams.get('preview'));
    const preview = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 20) : 0;
    const list = await docs.list();
    return json(res, 200, {
      docs: list.map((doc) => (preview
        ? { ...summary(doc), previewBlocks: (doc.blocks || []).slice(0, preview) }
        : summary(doc)))
    });
  });
  router.post('/api/docs', async (req, res) => json(res, 200, { doc: await docs.create(await readJson(req)) }));

  const DOC_RE = /^\/api\/docs\/([\w-]+)$/;
  router.get(DOC_RE, async (req, res, { params: [id] }) => {
    const doc = await docs.get(id);
    return doc ? json(res, 200, { doc }) : json(res, 404, { error: '文档不存在' });
  });
  router.patch(DOC_RE, async (req, res, { params: [id] }) => {
    if (!(await docs.get(id))) return json(res, 404, { error: '文档不存在' });
    return json(res, 200, { doc: await docs.update(id, await readJson(req)) });
  });
  router.delete(DOC_RE, async (req, res, { params: [id] }) => {
    const removed = await docs.removeToTrash(id);
    return removed ? json(res, 200, { ok: true, trashFile: removed.trashFile }) : json(res, 404, { error: '文档不存在' });
  });
}
