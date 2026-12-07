import { promises as fs } from 'node:fs';
import path from 'node:path';
import { scanAssets, buildFolderTree, buildTags, hashId } from './seed.mjs';
import { probeImage, extType, mimeFor } from './images.mjs';
import { writeJsonAtomic } from './fsutil.mjs';
import { reconcile, normalizeRegistry, fingerprintFile } from './registry.mjs';

const UPLOAD_DIR = 'uploads';

export class Store {
  constructor(root, dataDir) {
    this.root = root;
    this.dataDir = dataDir;
    this.assetsFile = path.join(dataDir, 'assets.json');
    this.stateFile = path.join(dataDir, 'state.json');
    this.registryFile = path.join(dataDir, 'asset-registry.json');
    this.uploadDir = path.join(dataDir, UPLOAD_DIR);
    this.assets = [];
    this.byId = new Map();
    this.overrides = {};
    this.uploads = [];
    this.registry = null;
    this.lastReconcile = null;
  }

  // A4：把扫描结果的 id 换成注册表里的稳定 id（文件移动/改名后沿用旧 id）
  async assignStableIds(scanned) {
    let raw = null;
    try { raw = JSON.parse(await fs.readFile(this.registryFile, 'utf8')); } catch {}
    const files = [];
    for (const a of scanned) {
      try {
        const st = await fs.stat(path.join(this.root, a.rel));
        files.push({ rel: a.rel, size: st.size, mtimeMs: st.mtimeMs });
      } catch {}
    }
    const result = await reconcile(files, normalizeRegistry(raw), {
      hashId,
      fingerprint: (rel) => fingerprintFile(path.join(this.root, rel), files.find((f) => f.rel === rel).size),
      reservedIds: this.uploads.map((u) => u.id),
    });
    if (result.changed) await writeJsonAtomic(this.registryFile, result.registry);
    this.registry = result.registry;
    this.lastReconcile = result.report;
    const r = result.report;
    if (r.moved.length || r.revived.length || r.lost.length) {
      console.log(`[素材登记] 移动沿用 ${r.moved.length} · 失而复得 ${r.revived.length} · 新失联 ${r.lost.length} · 墓碑共 ${Object.keys(result.registry.tombstones).length}`);
    }
    return scanned
      .filter((a) => result.idByRel.has(a.rel))
      .map((a) => { const id = result.idByRel.get(a.rel); return { ...a, id, url: '/media/' + id, thumb: '/media/' + id }; });
  }

  async init() {
    await fs.mkdir(this.uploadDir, { recursive: true });
    let saved = { overrides: {}, uploads: [] };
    try { saved = JSON.parse(await fs.readFile(this.assetsFile, 'utf8')); } catch {}
    this.overrides = saved.overrides || {};
    this.uploads = saved.uploads || [];
    const scanned = await this.assignStableIds(await scanAssets(this.root));

    const merged = [];
    for (const a of scanned) {
      const ov = this.overrides[a.id] || {};
      if (ov.deleted) continue;
      merged.push({ ...a, ...ov, id: a.id, url: '/media/' + a.id, thumb: '/media/' + a.id });
    }
    for (const u of this.uploads) {
      const ov = this.overrides[u.id] || {};
      if (ov.deleted) continue;
      const abs = path.join(this.uploadDir, u.file);
      try { await fs.access(abs); } catch { continue; }
      merged.push({ ...u, ...ov, id: u.id, url: '/media/' + u.id, thumb: '/media/' + u.id });
    }
    this.assets = merged;
    this.byId = new Map(merged.map(a => [a.id, a]));
    return this;
  }

  /** 失联素材（墓碑）：供「断链素材重连」使用 */
  missing() {
    const t = this.registry?.tombstones || {};
    return Object.entries(t).map(([id, m]) => ({ id, rel: m.rel, size: m.size, lostAt: m.lostAt }));
  }

  async persist() {
    await writeJsonAtomic(this.assetsFile, { overrides: this.overrides, uploads: this.uploads });
  }

  list({ folder, tag, q, type, collection } = {}) {
    let out = this.assets;
    if (collection) out = out.filter(a => (a.collection || '其他') === collection);
    if (folder) out = out.filter(a => a.folder === folder || a.folder.startsWith(folder + '/'));
    if (tag) out = out.filter(a => a.tags.includes(tag));
    if (type) out = out.filter(a => a.type === type);
    if (q) {
      const s = q.toLowerCase();
      out = out.filter(a => a.name.toLowerCase().includes(s) || a.folder.toLowerCase().includes(s) || a.tags.some(t => t.toLowerCase().includes(s)));
    }
    return out;
  }

  get(id) { return this.byId.get(id); }

  folders() { return buildFolderTree(this.assets); }
  tags() { return buildTags(this.assets); }
  collections() {
    const order = ['吉祥物 IP', '章节序号', '转场动效', '主题动效', '整篇版式', '生活插图', '贴纸表情', '海报周边', '我的上传', '其他'];
    const counts = new Map();
    for (const a of this.assets) {
      const c = a.collection || '其他';
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    return order.filter(c => counts.has(c)).map(c => ({ name: c, count: counts.get(c) }));
  }

  async update(id, patch) {
    const a = this.byId.get(id);
    if (!a) return null;
    const clean = {};
    if (typeof patch.name === 'string') clean.name = patch.name.slice(0, 120);
    if (typeof patch.folder === 'string') clean.folder = patch.folder.slice(0, 120);
    if (typeof patch.collection === 'string') clean.collection = patch.collection.slice(0, 40);
    if (Array.isArray(patch.tags)) clean.tags = [...new Set(patch.tags.map(t => String(t).trim()).filter(Boolean))].slice(0, 30);
    this.overrides[id] = { ...(this.overrides[id] || {}), ...clean };
    Object.assign(a, clean);
    await this.persist();
    return a;
  }

  async remove(id) {
    const a = this.byId.get(id);
    if (!a) return false;
    this.overrides[id] = { ...(this.overrides[id] || {}), deleted: true };
    this.assets = this.assets.filter(x => x.id !== id);
    this.byId.delete(id);
    await this.persist();
    return true;
  }

  async addUpload({ name, folder, tags, buffer, ext }) {
    const type = extType(name) || (ext === 'gif' ? 'gif' : 'image');
    if (!type) throw new Error('不支持的文件类型');
    const id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const safeExt = (name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const file = id + '.' + safeExt;
    await fs.writeFile(path.join(this.uploadDir, file), buffer);
    const meta = await probeImage(path.join(this.uploadDir, file));
    const baseName = name.replace(/\.[^.]+$/, '').slice(0, 120) || '未命名素材';
    const asset = {
      id, name: baseName, type, file, rel: UPLOAD_DIR + '/' + file,
      folder: (folder || '上传').slice(0, 120),
      collection: '我的上传',
      tags: [...new Set((tags || []).map(t => String(t).trim()).filter(Boolean))].slice(0, 30),
      width: meta.width, height: meta.height, bytes: buffer.length,
      uploaded: true,
    };
    this.uploads.push(asset);
    const full = { ...asset, url: '/media/' + id, thumb: '/media/' + id };
    this.assets.push(full);
    this.byId.set(id, full);
    await this.persist();
    return full;
  }

  resolveMedia(id) {
    const a = this.byId.get(id);
    if (!a) return null;
    const abs = a.uploaded ? path.join(this.uploadDir, a.file) : path.join(this.root, a.rel);
    return { abs, mime: mimeFor(a.name + '.' + (a.rel.split('.').pop())), name: a.name };
  }

  async getState() {
    try { return JSON.parse(await fs.readFile(this.stateFile, 'utf8')); } catch { return { blocks: [], mode: 'wechat' }; }
  }
  async saveState(state) {
    const layoutRaw = state.layout || {};
    const clean = {
      blocks: Array.isArray(state.blocks) ? state.blocks : [],
      mode: state.mode === 'xhs' ? 'xhs' : 'wechat',
      lastTemplate: typeof state.lastTemplate === 'string' ? state.lastTemplate : '',
      // M2：当前正在编辑的文稿 id（data/docs/<id>.json），只接受合法 id
      currentDocId: typeof state.currentDocId === 'string' && /^[\w-]{1,64}$/.test(state.currentDocId) ? state.currentDocId : '',
      layout: {
        density: ['A', 'B', 'C'].includes(layoutRaw.density) ? layoutRaw.density : 'B',
        whitespace: ['standard', 'immersive'].includes(layoutRaw.whitespace) ? layoutRaw.whitespace : 'standard',
        darkPreview: !!layoutRaw.darkPreview
      }
    };
    await writeJsonAtomic(this.stateFile, clean);
    return clean;
  }
}