// B1 静态路由：/features/* 与 /api/features/static/* → app/features/，含防目录穿越。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../../server/router.mjs';
import { register } from '../../server/routes/features/index.mjs';

function fakeRes() {
  return {
    status: 0,
    headers: null,
    body: '',
    writeHead(code, headers) { this.status = code; this.headers = headers || {}; },
    end(body) { this.body = body == null ? '' : String(body); },
  };
}

async function request(router, pathname) {
  const hit = router.match('GET', pathname);
  assert.ok(hit, '未注册路由：' + pathname);
  const res = fakeRes();
  await hit.handler({}, res, { params: hit.params, ctx: {} });
  return res;
}

test('静态路由：两个前缀都能取到 app/features 模块', async () => {
  const router = createRouter();
  register(router, {});
  const alias = await request(router, '/api/features/static/lint/index.mjs');
  assert.equal(alias.status, 200);
  assert.match(alias.headers['content-type'], /text\/javascript/);
  assert.match(alias.body, /export function lintHtml/);
  const design = await request(router, '/features/lint/index.mjs');
  assert.equal(design.status, 200);
  assert.match(design.body, /export function lintHtml/);
});

test('静态路由：目录穿越、空字节、非 JS 扩展、缺失文件都被拒绝', async () => {
  const router = createRouter();
  register(router, {});
  const cases = [
    ['/api/features/static/../server.mjs', 403],
    ['/api/features/static/..%5Cserver.mjs', 403],
    ['/api/features/static/%2e%2e%2fserver.mjs', 403],
    ['/api/features/static/%00x.mjs', 400],
    ['/api/features/static/lint/limits.json', 404],
    ['/api/features/static/nope.mjs', 404],
    ['/api/features/static/lint', 404],
  ];
  for (const [pathname, status] of cases) {
    const res = await request(router, pathname);
    assert.equal(res.status, status, pathname);
  }
});

test('静态路由：只注册 GET', () => {
  const router = createRouter();
  register(router, {});
  assert.equal(router.match('POST', '/api/features/static/lint/index.mjs'), null);
});