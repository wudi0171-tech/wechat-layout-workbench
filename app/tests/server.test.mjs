// A6 回归：原子写 + 路由 + 服务端 API 冒烟（真实起服务，PORT=0 + 临时 DATA_DIR，不碰真实 app/data）。
// 运行：node --test "app/tests/**/*.test.mjs"
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeJsonAtomic, writeFileAtomic } from '../lib/fsutil.mjs';
import { createRouter } from '../server/router.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..');
const realData = path.join(appDir, 'data');
const fixtureDir = path.join(here, 'fixtures', 'data');
const sha = (f) => (fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : null);
const tmpLeft = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'));

// ---------------------------------------------------------------- fsutil
test('原子写：内容正确、格式与原 JSON.stringify(x, null, 2) 一致、无残留临时文件', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-atomic-'));
  const f = path.join(dir, 'a.json');
  const obj = { a: 1, 中文: ['x', { y: true }] };
  await writeJsonAtomic(f, obj);
  assert.equal(fs.readFileSync(f, 'utf8'), JSON.stringify(obj, null, 2));
  assert.deepEqual(tmpLeft(dir), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('原子写：同一文件并发写按调用顺序落盘，最终为最后一次', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-atomic-'));
  const f = path.join(dir, 'b.json');
  const order = [];
  await Promise.all(Array.from({ length: 30 }, (_, i) => writeJsonAtomic(f, { i }).then(() => order.push(i))));
  assert.deepEqual(order, Array.from({ length: 30 }, (_, i) => i));
  assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { i: 29 });
  assert.deepEqual(tmpLeft(dir), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('原子写：一次失败不阻塞同文件后续写入', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-atomic-'));
  const f = path.join(dir, 'c.json');
  await assert.rejects(writeFileAtomic(f, Symbol('bad'))); // writeFile 拒收 Symbol
  await writeJsonAtomic(f, { ok: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { ok: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---------------------------------------------------------------- router
test('路由：按注册顺序、方法过滤、正则捕获参数', () => {
  const r = createRouter();
  const h1 = () => 1, h2 = () => 2, h3 = () => 3;
  r.get('/api/x', h1);
  r.patch(/^\/api\/x\/([\w-]+)$/, h2);
  r.add('*', /^\/api\/x\/.*$/, h3);
  assert.equal(r.match('GET', '/api/x').handler, h1);
  assert.equal(r.match('POST', '/api/x'), null);
  const m = r.match('PATCH', '/api/x/ab-1');
  assert.equal(m.handler, h2);
  assert.deepEqual(m.params, ['ab-1']);
  assert.equal(r.match('PUT', '/api/x/ab-1').handler, h3);
});

// ---------------------------------------------------------------- server
let child, base, dataDir, serviceLog = '';
const realBefore = {};

before(async () => {
  for (const f of ['state.json', 'archives.json', 'assets.json']) realBefore[f] = sha(path.join(realData, f));
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-data-'));
  for (const f of ['state.json', 'archives.json', 'assets.json']) fs.copyFileSync(path.join(fixtureDir, f), path.join(dataDir, f));
  const env = { ...process.env, PORT: '0', DATA_DIR: dataDir };
  delete env.HOST;
  child = spawn(process.execPath, [path.join(appDir, 'server.mjs')], {
    cwd: appDir, env, stdio: ['ignore', 'pipe', 'pipe'],
  });
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务 60s 内未启动：\n' + serviceLog)), 60000);
    const onData = (d) => {
      serviceLog += d.toString();
      const m = serviceLog.match(/http:\/\/localhost:(\d+)/);
      if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}`); }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (d) => { serviceLog += d.toString(); });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`服务提前退出 code=${code}\n${serviceLog}`)); });
  });
});

after(() => {
  child?.kill();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

const api = async (method, p, body) => {
  const res = await fetch(base + p, {
    method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, type, body: type.includes('json') ? await res.json() : await res.text(), headers: res.headers };
};

test('服务：PORT=0 随机端口启动，监听端口不是 5230', () => {
  assert.ok(base && !base.endsWith(':5230'), base);
});

test('服务：未传 HOST 时默认只监听 127.0.0.1', () => {
  assert.match(serviceLog, /\[监听地址\] 127\.0\.0\.1:\d+/);
  assert.doesNotMatch(serviceLog, /\[监听地址\] (?:0\.0\.0\.0|::):\d+/);
});

test('API：bootstrap 返回 60 组件 / 14 模板 / 9 分类', async () => {
  const r = await api('GET', '/api/bootstrap');
  assert.equal(r.status, 200);
  assert.equal(r.body.components.length, 61);
  assert.equal(r.body.templates.length, 14);
  assert.equal(r.body.categories.length, 9);
  assert.deepEqual(r.body.modes, ['wechat', 'xhs']);
  assert.ok(Array.isArray(r.body.chapterIndex));
  assert.ok(r.body.assetCount > 0);
});

test('API：state 读取与夹具一致；保存后磁盘格式不变、无残留临时文件', async () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'state.json'), 'utf8'));
  const g = await api('GET', '/api/state');
  assert.deepEqual(g.body, fixture);
  const p = await api('POST', '/api/state', { ...fixture, mode: 'xhs', junk: 1 });
  assert.equal(p.status, 200);
  assert.equal(p.body.mode, 'xhs');
  assert.equal('junk' in p.body, false);
  assert.equal(fs.readFileSync(path.join(dataDir, 'state.json'), 'utf8'), JSON.stringify(p.body, null, 2));
  assert.deepEqual(tmpLeft(dataDir), []);
});

test('API：state 记住当前文稿 id（M2），非法 id 被清成空串', async () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'state.json'), 'utf8'));
  const ok = await api('POST', '/api/state', { ...fixture, currentDocId: 'armwq3ycw9dln8' });
  assert.equal(ok.body.currentDocId, 'armwq3ycw9dln8');
  assert.equal((await api('GET', '/api/state')).body.currentDocId, 'armwq3ycw9dln8');
  const bad = await api('POST', '/api/state', { ...fixture, currentDocId: '../state' });
  assert.equal(bad.body.currentDocId, '');
});

test('API：state 并发保存 20 次，落盘为合法 JSON 且是其中一次的内容', async () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'state.json'), 'utf8'));
  const sent = Array.from({ length: 20 }, (_, i) => ({ ...fixture, lastTemplate: 't' + i }));
  await Promise.all(sent.map((s) => api('POST', '/api/state', s)));
  const disk = JSON.parse(fs.readFileSync(path.join(dataDir, 'state.json'), 'utf8'));
  assert.ok(sent.some((s) => s.lastTemplate === disk.lastTemplate));
  assert.deepEqual(tmpLeft(dataDir), []);
});

test('API：存档增删改查行为与改造前一致', async () => {
  const n0 = (await api('GET', '/api/archive')).body.archives.length;
  assert.equal(n0, 6);
  const c = await api('POST', '/api/archive', { title: '测试稿', mode: 'xhs', blocks: [{ uid: 'x', componentId: 'body-paragraph', params: {} }], wordCount: 3 });
  assert.equal(c.status, 200);
  const id = c.body.archive.id;
  assert.match(id, /^ar/);
  assert.equal((await api('GET', '/api/archive')).body.archives[0].id, id); // 新存档在最前
  assert.equal((await api('PATCH', `/api/archive/${id}`, { title: '改名' })).body.archive.title, '改名');
  assert.equal((await api('GET', `/api/archive/${id}`)).body.archive.title, '改名');
  const removed = await api('DELETE', `/api/archive/${id}`);
  assert.equal(removed.body.ok, true);
  assert.match(removed.body.trashFile, new RegExp(`^${id}\\.\\d+\\.json$`));
  assert.equal((await api('GET', '/api/archive')).body.archives.length, n0);
  assert.equal((await api('GET', '/api/archive/nope')).status, 404);
  assert.equal((await api('PATCH', '/api/archive/nope', { title: 'x' })).status, 404);
  assert.equal((await api('DELETE', '/api/archive/nope')).body.ok, true); // 原行为：删不存在也返回 ok
  assert.deepEqual(tmpLeft(dataDir), []);
});

test('API：/api/docs 增删改查；存档兼容层与文档共用同一份数据', async () => {
  const list0 = (await api('GET', '/api/docs')).body.docs;
  assert.equal(list0.length, (await api('GET', '/api/archive')).body.archives.length);
  assert.ok(list0.every((d) => !('blocks' in d) && !('previewBlocks' in d) && typeof d.blockCount === 'number'));
  const c = await api('POST', '/api/docs', { title: '新文档', mode: 'xhs', themeId: 'liubai', source: '# 原文', blocks: [] });
  assert.equal(c.status, 200);
  const id = c.body.doc.id;
  assert.equal(c.body.doc.schema, 1);
  assert.ok(fs.existsSync(path.join(dataDir, 'docs', id + '.json')));
  const u = await api('PATCH', `/api/docs/${id}`, { title: '改名', blocks: [{ uid: 'q0', componentId: 'title-card', params: {} }] });
  assert.equal(u.body.doc.title, '改名');
  assert.equal(u.body.doc.source, '# 原文');
  const ar = await api('GET', `/api/archive/${id}`);
  assert.equal(ar.body.archive.templateId, 'liubai', '兼容层能读到新文档');
  assert.equal((await api('DELETE', `/api/docs/${id}`)).body.ok, true);
  assert.equal((await api('GET', `/api/docs/${id}`)).status, 404);
  assert.equal((await api('DELETE', `/api/docs/${id}`)).status, 404);
  assert.equal((await api('GET', '/api/docs/..%2Fstate')).status, 404);
  assert.deepEqual(tmpLeft(path.join(dataDir, 'docs')), []);
});

test('API：素材列表 / 集合 / 目录可用，筛选参数生效', async () => {
  const all = await api('GET', '/api/assets');
  assert.equal(all.status, 200);
  assert.ok(all.body.assets.length > 0);
  const gifs = await api('GET', '/api/assets?type=gif');
  assert.ok(gifs.body.assets.every((a) => a.type === 'gif'));
  assert.equal((await api('GET', '/api/collections')).status, 200);
  assert.equal((await api('GET', '/api/folders')).status, 200);
  assert.equal((await api('PATCH', '/api/assets/nope', { name: 'x' })).status, 404);
});

test('API：素材上传超过 20MB 返回 413', async () => {
  const boundary = '----wx-upload-limit';
  const body = Buffer.alloc(20 * 1024 * 1024 + 1, 0x61);
  const result = await new Promise((resolve, reject) => {
    const req = http.request(base + '/api/assets', {
      method: 'POST',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}`, 'content-length': String(body.length) },
    }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
    });
    req.on('error', reject);
    req.end(body);
  });
  assert.equal(result.status, 413);
  assert.equal(result.body.error, '上传文件过大（上限 20MB）');
});

test('API：未知接口 / 未注册方法返回 404「未知接口」', async () => {
  for (const [m, p] of [['GET', '/api/nope'], ['PUT', '/api/state'], ['POST', '/api/assets/abc']]) {
    const r = await api(m, p);
    assert.equal(r.status, 404, `${m} ${p}`);
    assert.equal(r.body.error, '未知接口');
  }
});

test('API：坏 JSON 返回 500 与错误信息', async () => {
  const res = await fetch(base + '/api/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, 'JSON 解析失败');
});

test('静态与媒体：首页、404、素材全量与 Range 读取', async () => {
  const home = await api('GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.type, /text\/html/);
  assert.equal((await api('GET', '/no-such-file.js')).status, 404);
  const asset = (await api('GET', '/api/assets')).body.assets[0];
  const full = await fetch(base + asset.url);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  const part = await fetch(base + asset.url, { headers: { range: 'bytes=0-9' } });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 10);
  assert.equal((await fetch(base + '/media/nope')).status, 404);
});

test('静态：同构引擎经 /shared/engine.mjs 提供给浏览器', async () => {
  const r = await fetch(base + '/shared/engine.mjs');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type') || '', /text\/javascript/);
  assert.match(await r.text(), /export function renderArticleHtml/);
  assert.equal((await fetch(base + '/shared/nope.mjs')).status, 404);
});

test('功能扩展路由：/features/* 分发到功能路由（防穿越）；manifest 可取且 MIME 正确', async () => {
  const js = await fetch(base + '/features/lint/index.mjs');
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type') || '', /text\/javascript/);
  assert.equal((await fetch(base + '/features/..%2fcli.mjs')).status, 403);
  assert.equal((await fetch(base + '/features/nope.mjs')).status, 404);
  const mf = await fetch(base + '/manifest.webmanifest');
  assert.equal(mf.status, 200);
  assert.match(mf.headers.get('content-type') || '', /application\/manifest\+json/);
  assert.equal((await mf.json()).display, 'standalone');
  assert.match((await api('GET', '/')).body, /<link rel="manifest" href="\/manifest\.webmanifest"/);
});

test('隔离：测试全程未改动真实 app/data', () => {
  for (const f of ['state.json', 'archives.json', 'assets.json']) assert.equal(sha(path.join(realData, f)), realBefore[f], f);
});
