// A5 文档模型：每篇一个文件 data/docs/<id>.json（用户已选「每篇一个文件」）。
//
// Schema v1：{ schema, id, title, mode, themeId, layout, blocks, source, wordCount, createdAt, updatedAt }
//   themeId 即旧存档的 templateId；layout 为排版档位（可为 null）；source 为导入原文（C1 无损重排用，可为 ''）。
// 删除 = 移入 data/docs/.trash/（可恢复），不做物理删除。
// 迁移：首次启动把 data/archives.json 逐篇写成 docs/<id>.json；archives.json 原样保留不动（只读备份）。
//   幂等：已存在同 id 文件则跳过；迁移完成写 docs/_migration.json 标记。
// 旧接口 /api/archive 由本模块兼容实现（返回形状与改造前完全相同），前端不用改。
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { writeJsonAtomic } from './fsutil.mjs';

export const DOC_SCHEMA = 1;
const ID_RE = /^[\w-]{1,64}$/;
const MODES = new Set(['wechat', 'xhs']);
const MARKER = '_migration.json';

export const isValidDocId = (id) => typeof id === 'string' && ID_RE.test(id) && !id.startsWith('_');

const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** 把任意输入规整为合法文档（不信任客户端字段） */
export function normalizeDoc(input, { id, now = Date.now() } = {}) {
  const d = input && typeof input === 'object' ? input : {};
  return {
    schema: DOC_SCHEMA,
    id,
    title: String(d.title || '未命名文章').slice(0, 80),
    mode: MODES.has(d.mode) ? d.mode : 'wechat',
    themeId: typeof d.themeId === 'string' ? d.themeId.slice(0, 64) : (typeof d.templateId === 'string' ? d.templateId.slice(0, 64) : ''),
    layout: d.layout && typeof d.layout === 'object' ? d.layout : null,
    blocks: Array.isArray(d.blocks) ? d.blocks : [],
    source: typeof d.source === 'string' ? d.source : '',
    wordCount: Number(d.wordCount) || 0,
    createdAt: Number(d.createdAt) || now,
    updatedAt: Number(d.updatedAt) || now,
  };
}

/** 文档 → 旧存档形状（字段与顺序和改造前 POST /api/archive 生成的记录一致） */
export function docToArchive(doc) {
  return {
    ...(doc.extra || {}),
    id: doc.id, title: doc.title, mode: doc.mode, templateId: doc.themeId,
    blocks: doc.blocks, wordCount: doc.wordCount, createdAt: doc.createdAt, updatedAt: doc.updatedAt,
  };
}

/** 旧存档 → 文档（迁移用；保留全部已知字段，未知字段放进 extra 不丢） */
export function archiveToDoc(ar) {
  const known = new Set(['id', 'title', 'mode', 'templateId', 'blocks', 'wordCount', 'createdAt', 'updatedAt']);
  const doc = normalizeDoc({ ...ar, themeId: ar.templateId }, { id: ar.id });
  // 迁移必须零改写：标题、模式等直接沿用原值（normalizeDoc 的截断/兜底只防坏数据）
  if (typeof ar.title === 'string') doc.title = ar.title;
  if (typeof ar.mode === 'string') doc.mode = ar.mode;
  const extra = Object.fromEntries(Object.entries(ar).filter(([k]) => !known.has(k)));
  if (Object.keys(extra).length) doc.extra = extra;
  return doc;
}

export class DocStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.dir = path.join(dataDir, 'docs');
    this.trash = path.join(this.dir, '.trash');
    this.archiveFile = path.join(dataDir, 'archives.json');
    this.migration = null;
  }

  file(id) { return path.join(this.dir, id + '.json'); }

  async init() {
    await fs.mkdir(this.trash, { recursive: true });
    this.migration = await this.migrateArchives();
    return this;
  }

  /** 幂等迁移：archives.json → docs/<id>.json；返回 { migrated, skipped, total } */
  async migrateArchives() {
    let list = [];
    try { list = JSON.parse(await fs.readFile(this.archiveFile, 'utf8')); } catch { return { migrated: 0, skipped: 0, total: 0, source: 'none' }; }
    if (!Array.isArray(list)) return { migrated: 0, skipped: 0, total: 0, source: 'invalid' };
    let migrated = 0, skipped = 0;
    const markerFile = path.join(this.dir, MARKER);
    let marker = null;
    try { marker = JSON.parse(await fs.readFile(markerFile, 'utf8')); } catch {}
    const done = new Set(marker?.ids || []);
    for (const ar of list) {
      if (!ar || !isValidDocId(ar.id)) { skipped += 1; continue; }
      // 已迁移过的 id 不再重建（即使用户之后删除了它，也不会被旧存档「复活」）
      if (done.has(ar.id)) { skipped += 1; continue; }
      try { await fs.access(this.file(ar.id)); skipped += 1; done.add(ar.id); continue; } catch {}
      await writeJsonAtomic(this.file(ar.id), archiveToDoc(ar));
      done.add(ar.id);
      migrated += 1;
    }
    if (migrated || !marker) {
      await writeJsonAtomic(markerFile, { schema: DOC_SCHEMA, from: 'archives.json', ids: [...done].sort(), at: marker?.at || Date.now() });
    }
    return { migrated, skipped, total: list.length, source: 'archives.json' };
  }

  async get(id) {
    if (!isValidDocId(id)) return null;
    try { return JSON.parse(await fs.readFile(this.file(id), 'utf8')); } catch { return null; }
  }

  /** 全部文档，按 createdAt 倒序（与旧存档「新的在前」一致），同时间按 id 排 */
  async list() {
    let names = [];
    try { names = await fs.readdir(this.dir); } catch { return []; }
    const docs = [];
    for (const n of names) {
      if (!n.endsWith('.json') || n.startsWith('_') || n.startsWith('.')) continue;
      const d = await this.get(n.slice(0, -5));
      if (d) docs.push(d);
    }
    return docs.sort((a, b) => (b.createdAt - a.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  async create(input, { prefix = 'd' } = {}) {
    const now = Date.now();
    let id = newId(prefix);
    while (await this.get(id)) id = newId(prefix);
    const doc = normalizeDoc(input, { id, now });
    doc.createdAt = now; doc.updatedAt = now;
    await writeJsonAtomic(this.file(id), doc);
    return doc;
  }

  /** 只更新传入的字段；未知字段忽略 */
  async update(id, patch) {
    const doc = await this.get(id);
    if (!doc) return null;
    const p = patch && typeof patch === 'object' ? patch : {};
    if (typeof p.title === 'string' && p.title) doc.title = p.title.slice(0, 80);
    if (MODES.has(p.mode)) doc.mode = p.mode;
    if (typeof p.themeId === 'string') doc.themeId = p.themeId.slice(0, 64);
    if (p.layout === null || (p.layout && typeof p.layout === 'object')) doc.layout = p.layout;
    if (Array.isArray(p.blocks)) doc.blocks = p.blocks;
    if (typeof p.source === 'string') doc.source = p.source;
    if (p.wordCount !== undefined) doc.wordCount = Number(p.wordCount) || 0;
    doc.updatedAt = Date.now();
    await writeJsonAtomic(this.file(id), doc);
    return doc;
  }

  /** 移入回收站并返回实际文件名；不存在返回 null */
  async removeToTrash(id) {
    if (!isValidDocId(id)) return null;
    const trashFile = `${id}.${Date.now()}.json`;
    try {
      await fs.rename(this.file(id), path.join(this.trash, trashFile));
      return { trashFile };
    } catch {
      return null;
    }
  }

  /** 移入回收站（可恢复）。不存在返回 false */
  async remove(id) {
    return Boolean(await this.removeToTrash(id));
  }
}
