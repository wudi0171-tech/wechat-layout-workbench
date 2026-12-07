// A4 稳定素材 ID：两阶段扫描 + 失联池一对一消费匹配 + 墓碑。
//
// 背景：旧算法 id = hashId(相对路径)，文件一移动 id 就变，画布里的图会断（2026-11-20 已发生过）。
// 规则：
//   阶段 1：本次扫描到的 rel 在注册表里有记录（先查在线记录，再查墓碑）→ 沿用该 id，标记「在线」。
//           即「路径即身份」：原地替换内容、删除后在原路径放回，都视为同一素材。
//   阶段 2：注册表里本次没出现的 id 进入「失联池」（含此前的墓碑）。
//           本次新出现的 rel（按 rel 排序，保证确定性）按 size + 指纹 在失联池里一对一消费匹配：
//           命中即继承旧 id 并移出失联池（= 文件被移动/改名）；在线 id 永远不会被抢占（复制出的副本拿新 id）。
//           未命中 → 新 id = hashId(rel)；若该 id 已被占用（例如原文件移走后在原路径新建同名文件），
//           依次尝试 hashId(rel + '#1')、'#2'…，保证全局唯一。
//   收尾：仍在失联池里的 id 记为墓碑 { rel, size, fp, lostAt }，不删除，供以后「断链素材重连」与失而复得。
//
// 兼容性：注册表为空时，每个文件都走「未命中」分支，id = hashId(rel)，与旧算法完全一致，现有 id 零迁移。
//
// 指纹 fp：sha1(size + 文件头 64KB + 文件尾 64KB)。素材库约 540 个文件 / 650MB，全量 sha1 首次启动太慢；
// 采样指纹只用于在「失联池」这个很小的集合里配对，误配需要同体积且首尾 128KB 完全相同，实际可忽略。
// 指纹按 size + mtimeMs 缓存，文件没动就不重算。
import { promises as fs } from 'node:fs';
import crypto from 'node:crypto';

export const REGISTRY_SCHEMA = 1;
const SAMPLE = 64 * 1024;

export async function fingerprintFile(abs, size) {
  const fh = await fs.open(abs, 'r');
  try {
    const hash = crypto.createHash('sha1');
    hash.update(String(size) + ':');
    const headLen = Math.min(SAMPLE, size);
    const head = Buffer.alloc(headLen);
    if (headLen) await fh.read(head, 0, headLen, 0);
    hash.update(head);
    if (size > SAMPLE) {
      const tailLen = Math.min(SAMPLE, size - SAMPLE);
      const tail = Buffer.alloc(tailLen);
      await fh.read(tail, 0, tailLen, size - tailLen);
      hash.update(tail);
    }
    return hash.digest('hex');
  } finally {
    await fh.close();
  }
}

export function emptyRegistry() {
  return { schema: REGISTRY_SCHEMA, entries: {}, tombstones: {} };
}

export function normalizeRegistry(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    schema: REGISTRY_SCHEMA,
    entries: r.entries && typeof r.entries === 'object' ? r.entries : {},
    tombstones: r.tombstones && typeof r.tombstones === 'object' ? r.tombstones : {},
  };
}

/**
 * @param {Array<{rel:string,size:number,mtimeMs:number}>} files 本次扫描到的文件
 * @param {object} registry 上次的注册表（normalizeRegistry 之后）
 * @param {{ hashId:(s:string)=>string, fingerprint:(rel:string)=>Promise<string>, now?:number, reservedIds?:Iterable<string> }} deps
 * @returns {Promise<{ idByRel: Map<string,string>, registry: object, changed: boolean, report: object }>}
 */
export async function reconcile(files, registry, deps) {
  const { hashId, fingerprint, now = Date.now(), reservedIds = [] } = deps;
  const prev = normalizeRegistry(registry);
  const relToId = new Map();
  for (const [id, e] of Object.entries(prev.entries)) if (e && typeof e.rel === 'string') relToId.set(e.rel, id);
  for (const [id, t] of Object.entries(prev.tombstones)) {
    if (t && typeof t.rel === 'string' && !relToId.has(t.rel) && !(id in prev.entries)) relToId.set(t.rel, id);
  }

  const sorted = [...files].sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  const idByRel = new Map();
  const nextEntries = {};
  const alive = new Set();
  const report = { kept: 0, moved: [], created: [], lost: [], revived: [], fingerprinted: 0 };

  const fpFor = async (f, cached) => {
    if (cached && cached.fp && cached.size === f.size && cached.mtimeMs === f.mtimeMs) return cached.fp;
    report.fingerprinted += 1;
    return fingerprint(f.rel);
  };

  // ---- 阶段 1：rel 命中 ----
  const fresh = [];
  for (const f of sorted) {
    const id = relToId.get(f.rel);
    if (id && !alive.has(id)) {
      const fp = await fpFor(f, prev.entries[id]);
      nextEntries[id] = { rel: f.rel, size: f.size, mtimeMs: f.mtimeMs, fp };
      idByRel.set(f.rel, id);
      alive.add(id);
      if (id in prev.entries) report.kept += 1;
      else report.revived.push({ id, from: prev.tombstones[id].rel, to: f.rel });
    } else {
      fresh.push(f);
    }
  }

  // ---- 阶段 2：失联池一对一消费 ----
  const pool = new Map(); // `${size}:${fp}` -> [id...]（按 id 排序，保证确定性）
  const lostMeta = {};
  const addToPool = (id, meta, fromTomb) => {
    if (!meta || !meta.fp || alive.has(id)) return;
    lostMeta[id] = { rel: meta.rel, size: meta.size, fp: meta.fp, lostAt: fromTomb ? meta.lostAt ?? now : now };
    const key = `${meta.size}:${meta.fp}`;
    if (!pool.has(key)) pool.set(key, []);
    pool.get(key).push(id);
  };
  for (const [id, e] of Object.entries(prev.entries)) addToPool(id, e, false);
  for (const [id, t] of Object.entries(prev.tombstones)) if (!(id in prev.entries)) addToPool(id, t, true);
  for (const ids of pool.values()) ids.sort();

  const taken = new Set([...alive, ...Object.keys(lostMeta), ...reservedIds]);
  for (const f of fresh) {
    const fp = await fpFor(f, null);
    const key = `${f.size}:${fp}`;
    const candidates = pool.get(key);
    let id;
    if (candidates && candidates.length) {
      id = candidates.shift();
      const wasTomb = id in prev.tombstones && !(id in prev.entries);
      (wasTomb ? report.revived : report.moved).push({ id, from: lostMeta[id].rel, to: f.rel });
      delete lostMeta[id];
    } else {
      id = hashId(f.rel);
      for (let n = 1; taken.has(id); n += 1) id = hashId(`${f.rel}#${n}`);
      report.created.push({ id, rel: f.rel });
    }
    taken.add(id);
    alive.add(id);
    nextEntries[id] = { rel: f.rel, size: f.size, mtimeMs: f.mtimeMs, fp };
    idByRel.set(f.rel, id);
  }

  // ---- 收尾：剩余失联 id → 墓碑 ----
  const nextTombs = {};
  for (const [id, meta] of Object.entries(lostMeta)) {
    nextTombs[id] = meta;
    if (id in prev.entries) report.lost.push({ id, rel: meta.rel });
  }
  // 没有指纹、无法入池的旧记录（理论上不会出现）也保留为墓碑，避免信息丢失
  for (const [id, e] of Object.entries(prev.entries)) {
    if (!alive.has(id) && !(id in nextTombs) && e) nextTombs[id] = { rel: e.rel, size: e.size, fp: e.fp || '', lostAt: now };
  }
  for (const [id, t] of Object.entries(prev.tombstones)) {
    if (!alive.has(id) && !(id in nextTombs) && t) nextTombs[id] = t;
  }

  const next = { schema: REGISTRY_SCHEMA, entries: sortKeys(nextEntries), tombstones: sortKeys(nextTombs) };
  const changed = JSON.stringify(next) !== JSON.stringify({ schema: REGISTRY_SCHEMA, entries: sortKeys(prev.entries), tombstones: sortKeys(prev.tombstones) });
  return { idByRel, registry: next, changed, report };
}

function sortKeys(obj) {
  return Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]));
}
