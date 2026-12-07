// B3 我的模板：存到 DATA_DIR/user-templates.json；接口在 /api/features/templates/...。
// 只存块序列（主题 + 模式），不复制文档 id；写入走原子写 + 串行队列。
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { json, readJson } from '../../http-util.mjs';
import { writeJsonAtomic } from '../../../lib/fsutil.mjs';

const SCHEMA = 1;
const MODES = new Set(['wechat', 'xhs']);
const MAX_BLOCKS = 500;

const fileOf = (dataDir) => path.join(dataDir, 'user-templates.json');
const newId = () => 'ut' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const summary = (t) => ({
  id: t.id, name: t.name, mode: t.mode, themeId: t.themeId,
  blockCount: t.blocks.length, createdAt: t.createdAt, updatedAt: t.updatedAt,
});

async function loadAll(dataDir) {
  let raw;
  try {
    raw = await fs.readFile(fileOf(dataDir), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  // 坏文件不静默覆盖：解析失败就报错，由调用方返回 500
  const data = JSON.parse(raw);
  if (!data || data.schema !== SCHEMA || !Array.isArray(data.templates)) throw new Error('user-templates.json 结构不正确');
  return data.templates.filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string' && Array.isArray(t.blocks));
}

function normalizeInput(input) {
  const d = input && typeof input === 'object' ? input : {};
  const name = String(d.name || '').trim().slice(0, 40);
  if (!name) return { error: '模板名称不能为空' };
  if (!MODES.has(d.mode)) return { error: 'mode 只支持 wechat 或 xhs' };
  if (!Array.isArray(d.blocks) || d.blocks.length === 0) return { error: '模板至少包含一个块' };
  if (d.blocks.length > MAX_BLOCKS) return { error: `模板块数不能超过 ${MAX_BLOCKS}` };
  const blocks = d.blocks.map((b) => ({
    uid: typeof b?.uid === 'string' ? b.uid.slice(0, 64) : '',
    componentId: typeof b?.componentId === 'string' ? b.componentId.slice(0, 64) : '',
    params: b?.params && typeof b.params === 'object' ? b.params : {},
  })).filter((b) => b.componentId);
  if (!blocks.length) return { error: '模板块缺少 componentId' };
  return {
    value: {
      name,
      mode: d.mode,
      themeId: typeof d.themeId === 'string' ? d.themeId.slice(0, 64) : '',
      blocks,
    },
  };
}

export function registerTemplates(router, ctx = {}) {
  const dataDir = ctx.dataDir;
  if (!dataDir) return;
  const send = ctx.json || json;
  const parseBody = ctx.readJson || readJson;
  const save = ctx.writeJsonAtomic || writeJsonAtomic;

  let queue = Promise.resolve();
  const locked = (fn) => {
    const run = queue.then(fn, fn);
    queue = run.then(() => {}, () => {});
    return run;
  };

  const readBody = async (req, res) => {
    try {
      return await parseBody(req);
    } catch {
      send(res, 400, { error: 'JSON 解析失败' });
      return null;
    }
  };

  router.get('/api/features/templates', async (req, res) => {
    try {
      return send(res, 200, { templates: (await loadAll(dataDir)).map(summary) });
    } catch (e) {
      return send(res, 500, { error: String(e?.message || e) });
    }
  });

  router.post('/api/features/templates', async (req, res) => {
    const body = await readBody(req, res);
    if (!body) return;
    const input = normalizeInput(body);
    if (input.error) return send(res, 400, { error: input.error });
    return locked(async () => {
      try {
        const list = await loadAll(dataDir);
        const now = Date.now();
        const template = { id: newId(), ...input.value, createdAt: now, updatedAt: now };
        list.push(template);
        await save(fileOf(dataDir), { schema: SCHEMA, templates: list });
        return send(res, 200, { template });
      } catch (e) {
        return send(res, 500, { error: String(e?.message || e) });
      }
    });
  });

  const ONE_RE = /^\/api\/features\/templates\/([\w-]+)$/;
  router.get(ONE_RE, async (req, res, { params: [id] }) => {
    try {
      const template = (await loadAll(dataDir)).find((t) => t.id === id);
      return template ? send(res, 200, { template }) : send(res, 404, { error: '模板不存在' });
    } catch (e) {
      return send(res, 500, { error: String(e?.message || e) });
    }
  });

  router.patch(ONE_RE, async (req, res, { params: [id] }) => {
    const body = await readBody(req, res);
    if (!body) return;
    const name = String(body?.name || '').trim().slice(0, 40);
    if (!name) return send(res, 400, { error: '模板名称不能为空' });
    return locked(async () => {
      try {
        const list = await loadAll(dataDir);
        const template = list.find((t) => t.id === id);
        if (!template) return send(res, 404, { error: '模板不存在' });
        template.name = name;
        template.updatedAt = Date.now();
        await save(fileOf(dataDir), { schema: SCHEMA, templates: list });
        return send(res, 200, { template });
      } catch (e) {
        return send(res, 500, { error: String(e?.message || e) });
      }
    });
  });

  router.delete(ONE_RE, async (req, res, { params: [id] }) => {
    return locked(async () => {
      try {
        const list = await loadAll(dataDir);
        const index = list.findIndex((t) => t.id === id);
        if (index < 0) return send(res, 404, { error: '模板不存在' });
        list.splice(index, 1);
        await save(fileOf(dataDir), { schema: SCHEMA, templates: list });
        return send(res, 200, { ok: true });
      } catch (e) {
        return send(res, 500, { error: String(e?.message || e) });
      }
    });
  });
}