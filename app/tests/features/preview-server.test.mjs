// D2 局域网只读预览：独立进程、token、按文档白名单的素材访问。
// 运行：node --test "app/tests/**/*.test.mjs"
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const previewPath = path.join(repoRoot, 'app', 'preview-server.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-preview-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let child;
let base;
let token;
let docBefore;

const upload = (id) => ({
  id, name: id, type: 'image', file: id + '.png', rel: 'uploads/' + id + '.png',
  folder: '上传', collection: '我的上传', tags: [], width: 1, height: 1, bytes: PNG.length, uploaded: true,
});

before(async () => {
  fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'uploads'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'uploads', 'u1.png'), PNG);
  fs.writeFileSync(path.join(tmp, 'uploads', 'u2.png'), PNG);
  fs.writeFileSync(path.join(tmp, 'assets.json'), JSON.stringify({ overrides: {}, uploads: [upload('u1'), upload('u2')] }));
  const doc = {
    schema: 1, id: 'd1', title: '预览测试', mode: 'wechat', themeId: '', layout: null,
    blocks: [
      { uid: 'b0', componentId: 'title-card', params: { kicker: 'PREVIEW', title: '预览测试', subtitle: '', author: '' } },
      { uid: 'b1', componentId: 'pure-image', params: { image: 'u1', caption: '白名单素材' } },
    ],
    source: '', wordCount: 0, createdAt: 1, updatedAt: 1,
  };
  docBefore = JSON.stringify(doc);
  fs.writeFileSync(path.join(tmp, 'docs', 'd1.json'), docBefore);

  child = spawn(process.execPath, [previewPath, '--port', '0'], {
    cwd: repoRoot, env: { ...process.env, DATA_DIR: tmp }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('预览服务 20s 内未启动：\n' + log)), 20000);
    const onData = (data) => {
      log += data.toString();
      const url = log.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      const tk = log.match(/token:\s*([0-9a-f]{16,})/);
      if (url && tk) {
        token = tk[1];
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${url[1]}`);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`预览服务提前退出 code=${code}\n${log}`)); });
  });
});

after(() => {
  child?.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const get = (p) => fetch(base + p);

test('预览：无 token / 错 token / 不存在的文档都被拒绝', async () => {
  assert.equal((await get('/preview/d1')).status, 403);
  assert.equal((await get(`/preview/d1?t=${'0'.repeat(token.length)}`)).status, 403);
  assert.equal((await get(`/preview/nope?t=${token}`)).status, 404);
  assert.equal((await get(`/preview/d1?t=${token}&x=1`)).status, 200);
});

test('预览：375 宽只读页，包含正文与素材白名单地址', async () => {
  const res = await get(`/preview/d1?t=${token}`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  assert.ok(html.includes('375px'));
  assert.ok(html.includes('预览测试'));
  assert.ok(html.includes(`/media/u1?d=d1&t=`));
  assert.ok(html.includes('暗黑'));
});

test('素材白名单：预览过的文档才能取它引用的素材', async () => {
  assert.equal((await get(`/media/u1?t=${token}&d=d1`)).status, 200);
  assert.equal((await get(`/media/u2?t=${token}&d=d1`)).status, 404);
  assert.equal((await get(`/media/u1?t=${token}`)).status, 404);
  assert.equal((await get(`/media/u1?d=d1`)).status, 403);
});

test('预览过的素材返回真实字节', async () => {
  const res = await get(`/media/u1?t=${token}&d=d1`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /image\/png/);
  assert.equal(Buffer.from(await res.arrayBuffer()).length, PNG.length);
});

test('其他路径 404；文档文件不被修改（只读）', async () => {
  assert.equal((await get(`/api/docs?t=${token}`)).status, 404);
  assert.equal((await get(`/?t=${token}`)).status, 404);
  assert.equal(fs.readFileSync(path.join(tmp, 'docs', 'd1.json'), 'utf8'), docBefore);
});