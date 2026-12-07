// B3 我的模板：/api/features/templates CRUD，落盘 DATA_DIR/user-templates.json。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRouter } from '../../server/router.mjs';
import { register } from '../../server/routes/features/index.mjs';
import { json } from '../../server/http-util.mjs';
import { writeJsonAtomic } from '../../lib/fsutil.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-templates-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function fakeRes() {
  return {
    status: 0,
    headers: null,
    body: '',
    parsed: null,
    writeHead(code, headers) { this.status = code; this.headers = headers || {}; },
    end(body) {
      this.body = body == null ? '' : String(body);
      const type = this.headers?.['content-type'] || '';
      this.parsed = type.includes('json') ? JSON.parse(this.body) : this.body;
    },
  };
}

function makeApi() {
  const router = createRouter();
  let body = null;
  let bodyError = null;
  const ctx = {
    dataDir: tmp,
    json,
    readJson: async () => { if (bodyError) throw bodyError; return body; },
    writeJsonAtomic,
  };
  register(router, ctx);
  return {
    setBody(value) { body = value; bodyError = null; },
    setBodyError(error) { bodyError = error; },
    async call(method, pathname) {
      const hit = router.match(method, pathname);
      assert.ok(hit, `${method} ${pathname} 未注册`);
      const res = fakeRes();
      await hit.handler({}, res, { params: hit.params, ctx });
      return res;
    },
  };
}

const block = (title) => [{ uid: 'u0', componentId: 'title-card', params: { title } }];

test('列表为空；创建后落盘并返回摘要/详情', async () => {
  const api = makeApi();
  const empty = await api.call('GET', '/api/features/templates');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.parsed.templates, []);

  api.setBody({ name: '晨间模板', mode: 'wechat', themeId: 'liubai', blocks: block('早晨') });
  const created = await api.call('POST', '/api/features/templates');
  assert.equal(created.status, 200);
  const tpl = created.parsed.template;
  assert.match(tpl.id, /^ut[\w-]+$/);
  assert.equal(tpl.name, '晨间模板');
  assert.equal(tpl.blocks.length, 1);

  const file = path.join(tmp, 'user-templates.json');
  const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(stored.schema, 1);
  assert.equal(stored.templates.length, 1);

  const list = await api.call('GET', '/api/features/templates');
  assert.equal(list.parsed.templates[0].blockCount, 1);
  assert.equal('blocks' in list.parsed.templates[0], false, '列表不含 blocks');

  const detail = await api.call('GET', `/api/features/templates/${tpl.id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.parsed.template.blocks[0].params.title, '早晨');
});

test('校验：空名称、无块、非法 mode、坏 JSON 都返回 400', async () => {
  const api = makeApi();
  const cases = [
    { name: '', mode: 'wechat', blocks: block('x') },
    { name: 'x', mode: 'weibo', blocks: block('x') },
    { name: 'x', mode: 'wechat', blocks: [] },
    { name: 'x', mode: 'wechat', blocks: [{ params: {} }] },
  ];
  for (const body of cases) {
    api.setBody(body);
    const res = await api.call('POST', '/api/features/templates');
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  api.setBodyError(new Error('JSON 解析失败'));
  const bad = await api.call('POST', '/api/features/templates');
  assert.equal(bad.status, 400);
});

test('重命名与持久化：重新注册后仍能读到', async () => {
  const api = makeApi();
  api.setBody({ name: '旧名字', mode: 'wechat', blocks: block('内容') });
  const created = await api.call('POST', '/api/features/templates');
  const id = created.parsed.template.id;

  api.setBody({ name: '新名字' });
  const renamed = await api.call('PATCH', `/api/features/templates/${id}`);
  assert.equal(renamed.status, 200);
  assert.equal(renamed.parsed.template.name, '新名字');

  api.setBody({ name: '   ' });
  assert.equal((await api.call('PATCH', `/api/features/templates/${id}`)).status, 400);
  api.setBody({ name: '合法名字' });
  assert.equal((await api.call('PATCH', '/api/features/templates/nope')).status, 404);

  const api2 = makeApi();
  const list = await api2.call('GET', '/api/features/templates');
  assert.ok(list.parsed.templates.some((t) => t.id === id && t.name === '新名字'));
});

test('删除：存在返回 ok，再次删除 404', async () => {
  const api = makeApi();
  api.setBody({ name: '待删除', mode: 'xhs', blocks: block('内容') });
  const created = await api.call('POST', '/api/features/templates');
  const id = created.parsed.template.id;

  const removed = await api.call('DELETE', `/api/features/templates/${id}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.parsed.ok, true);
  assert.equal((await api.call('DELETE', `/api/features/templates/${id}`)).status, 404);
});