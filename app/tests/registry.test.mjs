// A4 回归：稳定素材 ID（两阶段扫描 + 失联池一对一 + 墓碑）。
// 运行：node --test "app/tests/**/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reconcile, emptyRegistry } from '../lib/registry.mjs';
import { hashId } from '../lib/seed.mjs';
import { Store } from '../lib/store.mjs';
import { templates } from '../lib/ai-library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..', '..');

// ---------------------------------------------------------------- 纯函数
// 虚拟文件系统：rel -> { size, mtimeMs, fp }
function run(fsMap, registry, extra = {}) {
  const files = Object.entries(fsMap).map(([rel, f]) => ({ rel, size: f.size, mtimeMs: f.mtimeMs }));
  const calls = [];
  return reconcile(files, registry, {
    hashId, now: 1000, ...extra,
    fingerprint: async (rel) => { calls.push(rel); return fsMap[rel].fp; },
  }).then((r) => ({ ...r, calls }));
}
const F = (fp, size = 100, mtimeMs = 1) => ({ fp, size, mtimeMs });

test('注册表为空：id 与旧算法 hashId(rel) 完全一致（零迁移）', async () => {
  const r = await run({ 'a/1.gif': F('x'), 'a/2.png': F('y') }, emptyRegistry());
  assert.equal(r.idByRel.get('a/1.gif'), hashId('a/1.gif'));
  assert.equal(r.idByRel.get('a/2.png'), hashId('a/2.png'));
  assert.equal(r.changed, true);
});

test('移动/改名：同内容换路径，沿用旧 id', async () => {
  const r1 = await run({ 'a/cat.gif': F('cat') }, emptyRegistry());
  const old = r1.idByRel.get('a/cat.gif');
  const r2 = await run({ 'b/白猫.gif': F('cat', 100, 2) }, r1.registry);
  assert.equal(r2.idByRel.get('b/白猫.gif'), old);
  assert.deepEqual(r2.report.moved, [{ id: old, from: 'a/cat.gif', to: 'b/白猫.gif' }]);
  assert.deepEqual(Object.keys(r2.registry.tombstones), []);
});

test('复制：原文件仍在，同内容副本拿新 id，不抢占在线 id', async () => {
  const r1 = await run({ 'a/cat.gif': F('cat') }, emptyRegistry());
  const old = r1.idByRel.get('a/cat.gif');
  const r2 = await run({ 'a/cat.gif': F('cat'), 'b/cat-副本.gif': F('cat') }, r1.registry);
  assert.equal(r2.idByRel.get('a/cat.gif'), old);
  assert.notEqual(r2.idByRel.get('b/cat-副本.gif'), old);
  assert.equal(r2.idByRel.get('b/cat-副本.gif'), hashId('b/cat-副本.gif'));
});

test('两份同内容文件同时移动：一对一继承，不重复、不丢失', async () => {
  const r1 = await run({ 'a/1.gif': F('same'), 'a/2.gif': F('same') }, emptyRegistry());
  const olds = new Set(r1.idByRel.values());
  const r2 = await run({ 'b/1.gif': F('same'), 'b/2.gif': F('same') }, r1.registry);
  assert.deepEqual(new Set(r2.idByRel.values()), olds);
  assert.equal(new Set(r2.idByRel.values()).size, 2);
});

test('编辑后又移动：拿新 id，旧 id 进墓碑（留给断链重连）', async () => {
  const r1 = await run({ 'a/cat.gif': F('cat') }, emptyRegistry());
  const old = r1.idByRel.get('a/cat.gif');
  const r2 = await run({ 'b/cat.gif': F('cat-v2', 120) }, r1.registry);
  assert.notEqual(r2.idByRel.get('b/cat.gif'), old);
  assert.deepEqual(Object.keys(r2.registry.tombstones), [old]);
  assert.equal(r2.registry.tombstones[old].rel, 'a/cat.gif');
  assert.deepEqual(r2.report.lost, [{ id: old, rel: 'a/cat.gif' }]);
});

test('删除后在新位置恢复：从墓碑失而复得，保留首次失联时间', async () => {
  const r1 = await run({ 'a/cat.gif': F('cat') }, emptyRegistry());
  const old = r1.idByRel.get('a/cat.gif');
  const r2 = await run({}, r1.registry, { now: 2000 });
  assert.equal(r2.registry.tombstones[old].lostAt, 2000);
  const r3 = await run({}, r2.registry, { now: 3000 });
  assert.equal(r3.registry.tombstones[old].lostAt, 2000, '墓碑时间不应被刷新');
  const r4 = await run({ 'z/回来了.gif': F('cat') }, r3.registry, { now: 4000 });
  assert.equal(r4.idByRel.get('z/回来了.gif'), old);
  assert.deepEqual(r4.report.revived.map((x) => x.id), [old]);
  assert.deepEqual(Object.keys(r4.registry.tombstones), []);
});

test('同一路径内容被替换：路径优先沿用 id；同时出现的旧内容副本拿新 id', async () => {
  const r1 = await run({ 'a/x.gif': F('A') }, emptyRegistry());
  const idA = r1.idByRel.get('a/x.gif');
  assert.equal(idA, hashId('a/x.gif'));
  const r2 = await run({ 'b/x.gif': F('A'), 'a/x.gif': F('B', 200) }, r1.registry);
  assert.equal(r2.idByRel.get('a/x.gif'), idA, '路径即身份：原地替换视为同一素材');
  assert.notEqual(r2.idByRel.get('b/x.gif'), idA);
});

test('原文件移走后原路径出现新文件：新文件避开冲突，不抢移走文件的 id', async () => {
  const r1 = await run({ 'a/x.gif': F('A') }, emptyRegistry());
  const idA = r1.idByRel.get('a/x.gif');
  const r2 = await run({ 'b/x.gif': F('A') }, r1.registry); // A 移到 b/
  assert.equal(r2.idByRel.get('b/x.gif'), idA);
  const r3 = await run({ 'b/x.gif': F('A'), 'a/x.gif': F('C', 300) }, r2.registry);
  assert.equal(r3.idByRel.get('b/x.gif'), idA);
  assert.equal(r3.idByRel.get('a/x.gif'), hashId('a/x.gif#1'), 'hashId(rel) 已被占用，顺延');
});

test('删除后在原路径放回（内容可不同）：路径优先，从墓碑复活旧 id', async () => {
  const r1 = await run({ 'a/x.gif': F('A') }, emptyRegistry());
  const idA = r1.idByRel.get('a/x.gif');
  const r2 = await run({}, r1.registry);
  assert.ok(idA in r2.registry.tombstones);
  const r3 = await run({ 'a/x.gif': F('B', 999) }, r2.registry);
  assert.equal(r3.idByRel.get('a/x.gif'), idA);
  assert.deepEqual(r3.report.revived.map((x) => x.id), [idA]);
  assert.deepEqual(Object.keys(r3.registry.tombstones), []);
});

test('墓碑 id 不会分给别的新文件', async () => {
  const r1 = await run({ 'a/x.gif': F('A'), 'a/y.gif': F('Y') }, emptyRegistry());
  const idA = r1.idByRel.get('a/x.gif');
  const r2 = await run({ 'a/y.gif': F('Y') }, r1.registry); // A 被删 → 墓碑
  const r3 = await run({ 'a/y.gif': F('Y'), 'c/new.gif': F('N') }, r2.registry);
  assert.notEqual(r3.idByRel.get('c/new.gif'), idA);
  assert.ok(idA in r3.registry.tombstones);
});

test('指纹缓存：size 与 mtime 未变时不重算；第二次运行 changed=false', async () => {
  const fsMap = { 'a/1.gif': F('x'), 'a/2.gif': F('y') };
  const r1 = await run(fsMap, emptyRegistry());
  assert.equal(r1.calls.length, 2);
  const r2 = await run(fsMap, r1.registry);
  assert.equal(r2.calls.length, 0);
  assert.equal(r2.changed, false);
  const r3 = await run({ ...fsMap, 'a/1.gif': F('x', 100, 9) }, r2.registry);
  assert.deepEqual(r3.calls, ['a/1.gif']);
});

test('确定性：输入顺序打乱，结果相同', async () => {
  const base = await run({ 'a/1.gif': F('s'), 'a/2.gif': F('s'), 'a/3.gif': F('t') }, emptyRegistry());
  const moved = { 'c/9.gif': F('s'), 'b/8.gif': F('s'), 'a/3.gif': F('t') };
  const rA = await run(moved, base.registry);
  const rev = Object.fromEntries(Object.entries(moved).reverse());
  const rB = await run(rev, base.registry);
  assert.deepEqual([...rA.idByRel].sort(), [...rB.idByRel].sort());
  assert.deepEqual(rA.registry, rB.registry);
});

// ---------------------------------------------------------------- Store 集成（临时目录，真实文件移动）
const gif = (seed) => Buffer.concat([Buffer.from('GIF89a'), Buffer.from([16, 0, 16, 0]), Buffer.alloc(64, seed)]);

test('Store：真实移动文件后重启，id 不变且画布引用不断', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-root-'));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-data-'));
  try {
    const d1 = path.join(root, '03_动图素材库', '主题动效库', '旧目录');
    fs.mkdirSync(d1, { recursive: true });
    fs.writeFileSync(path.join(d1, 'mascot-cat.gif'), gif(1));
    fs.writeFileSync(path.join(d1, 'leaf.gif'), gif(2));
    const s1 = await new Store(root, data).init();
    const cat1 = s1.assets.find((a) => a.rel.endsWith('mascot-cat.gif'));
    assert.equal(cat1.id, hashId(cat1.rel));
    assert.ok(fs.existsSync(path.join(data, 'asset-registry.json')));

    const d2 = path.join(root, '03_动图素材库', '主题动效库', '吉祥物IP');
    fs.mkdirSync(d2, { recursive: true });
    fs.renameSync(path.join(d1, 'mascot-cat.gif'), path.join(d2, 'mascot-cat.gif'));
    const s2 = await new Store(root, data).init();
    const cat2 = s2.assets.find((a) => a.rel.endsWith('mascot-cat.gif'));
    assert.equal(cat2.id, cat1.id, '移动后 id 应不变');
    assert.equal(cat2.rel, '03_动图素材库/主题动效库/吉祥物IP/mascot-cat.gif');
    assert.ok(s2.resolveMedia(cat1.id), '旧 id 仍能取到文件');
    assert.deepEqual(s2.missing(), []);
    assert.equal(s2.lastReconcile.moved.length, 1);

    fs.rmSync(path.join(d1, 'leaf.gif'));
    const s3 = await new Store(root, data).init();
    assert.deepEqual(s3.missing().map((m) => m.rel), ['03_动图素材库/主题动效库/旧目录/leaf.gif']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test('Store：内置示例素材库首次登记，id 全部等于旧算法，模板引用的素材 id 都存在', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-data-'));
  try {
    const s = await new Store(ROOT, data).init();
    const scanned = s.assets.filter((a) => !a.uploaded);
    assert.ok(scanned.length >= 6, `素材数 ${scanned.length}`);
    const bad = scanned.filter((a) => a.id !== hashId(a.rel));
    assert.deepEqual(bad.map((a) => a.rel), []);
    const ids = new Set(s.assets.map((a) => a.id));
    const refs = [];
    for (const t of templates) for (const b of t.blocks) for (const v of Object.values(b.params || {})) {
      if (typeof v === 'string' && /^a[0-9a-z]{5,8}$/.test(v)) refs.push(v);
    }
    assert.ok(refs.length > 0, '模板里应有素材引用');
    assert.deepEqual(refs.filter((r) => !ids.has(r)), []);
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});
