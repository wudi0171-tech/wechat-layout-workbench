// A5 回归：文档按篇存储 + 旧存档迁移（真实数据夹具）+ /api/archive 兼容形状。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocStore, docToArchive, archiveToDoc, isValidDocId } from '../lib/docs.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureArchives = path.join(here, 'fixtures', 'data', 'archives.json');
const original = JSON.parse(fs.readFileSync(fixtureArchives, 'utf8'));

function tmpData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-docs-'));
  fs.copyFileSync(fixtureArchives, path.join(dir, 'archives.json'));
  return dir;
}
const docFiles = (dir) => fs.readdirSync(path.join(dir, 'docs')).filter((n) => n.endsWith('.json') && !n.startsWith('_')).sort();

test('迁移：6 篇存档逐篇落盘，经兼容层还原后与原数据完全相同（零丢字段、顺序不变）', async () => {
  const dir = tmpData();
  try {
    const s = await new DocStore(dir).init();
    assert.deepEqual(s.migration, { migrated: 6, skipped: 0, total: 6, source: 'archives.json' });
    assert.equal(docFiles(dir).length, 6);
    const back = (await s.list()).map(docToArchive);
    assert.deepEqual(back, original);
    for (const d of await s.list()) assert.equal(d.schema, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('迁移：archives.json 原样保留不动', async () => {
  const dir = tmpData();
  try {
    const before = fs.readFileSync(path.join(dir, 'archives.json'));
    await new DocStore(dir).init();
    assert.ok(before.equals(fs.readFileSync(path.join(dir, 'archives.json'))));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('迁移幂等：重复启动不重复写、不改已有文件', async () => {
  const dir = tmpData();
  try {
    await new DocStore(dir).init();
    const snap = Object.fromEntries(docFiles(dir).map((n) => [n, fs.readFileSync(path.join(dir, 'docs', n), 'utf8')]));
    const s2 = await new DocStore(dir).init();
    assert.equal(s2.migration.migrated, 0);
    assert.equal(s2.migration.skipped, 6);
    for (const [n, c] of Object.entries(snap)) assert.equal(fs.readFileSync(path.join(dir, 'docs', n), 'utf8'), c, n);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('迁移后删除的存档不会被旧 archives.json「复活」；删除进回收站可恢复', async () => {
  const dir = tmpData();
  try {
    const s = await new DocStore(dir).init();
    const id = original[0].id;
    assert.equal(await s.remove(id), true);
    assert.equal(await s.get(id), null);
    const trash = fs.readdirSync(path.join(dir, 'docs', '.trash'));
    assert.equal(trash.length, 1);
    assert.ok(trash[0].startsWith(id + '.'));
    const s2 = await new DocStore(dir).init();
    assert.equal(await s2.get(id), null);
    assert.equal((await s2.list()).length, 5);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('CRUD：新建 / 局部更新 / 列表倒序 / 非法字段被规整', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-docs-'));
  try {
    const s = await new DocStore(dir).init();
    assert.equal(s.migration.source, 'none');
    const a = await s.create({ title: 'A', mode: 'bogus', blocks: 'x', junk: 1 });
    assert.equal(a.mode, 'wechat');
    assert.deepEqual(a.blocks, []);
    assert.equal('junk' in a, false);
    await new Promise((r) => setTimeout(r, 5));
    const b = await s.create({ title: 'B', mode: 'xhs', source: '# 原文' });
    assert.deepEqual((await s.list()).map((d) => d.title), ['B', 'A']);
    const u = await s.update(b.id, { title: 'B2', blocks: [{ uid: 'q0', componentId: 'title-card', params: {} }], mode: 'nope' });
    assert.equal(u.title, 'B2');
    assert.equal(u.mode, 'xhs', '非法 mode 不覆盖');
    assert.equal(u.source, '# 原文', '未传字段保持不变');
    assert.ok(u.updatedAt >= b.updatedAt);
    assert.equal(await s.update('nope', { title: 'x' }), null);
    assert.equal(await s.remove('nope'), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('id 校验：拒绝路径穿越与保留名', () => {
  for (const bad of ['../x', 'a/b', '', '_migration', 'a'.repeat(65), 'a b']) assert.equal(isValidDocId(bad), false, bad);
  for (const ok of ['ar123', 'd-abc_1']) assert.equal(isValidDocId(ok), true, ok);
});

test('未知字段迁移后不丢：保存在 extra，兼容层原样返回', () => {
  const ar = { ...original[0], pinned: true };
  const doc = archiveToDoc(ar);
  assert.deepEqual(doc.extra, { pinned: true });
  assert.deepEqual(docToArchive(doc), { pinned: true, ...original[0] });
});
