// m1a-freeze 接口契约：前后端扩展入口存在且签名正确；扩展失败被隔离。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRouter } from '../server/router.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '..');
// A7 之后前端拆成 public/app.js + public/js/*.js：这里把它们拼起来当作「前端源码」检查
const jsDir = path.join(app, 'public', 'js');
const appJs = [path.join(app, 'public', 'app.js'), ...fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort().map((f) => path.join(jsDir, f))]
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n');

test('后端扩展入口：register(router, ctx) 可调用，且注册在核心路由之后（不能覆盖核心接口）', async () => {
  const { register } = await import(pathToFileURL(path.join(app, 'server', 'routes', 'features', 'index.mjs')).href);
  assert.equal(typeof register, 'function');
  const r = createRouter();
  register(r, {});
  const server = fs.readFileSync(path.join(app, 'server.mjs'), 'utf8');
  assert.ok(server.indexOf('registerCore(router') < server.indexOf('registerFeatures(router'));
  assert.ok(server.indexOf('registerDocs(router') < server.indexOf('registerFeatures(router'));
});

test('前端扩展入口：public/js/features/index.mjs 导出 install，且不依赖 Node', async () => {
  const src = fs.readFileSync(path.join(app, 'public', 'js', 'features', 'index.mjs'), 'utf8');
  assert.match(src, /export function install\s*\(/);
  assert.ok(!/from 'node:|require\(|process\./.test(src));
});

test('前端以动态 import 加载扩展并捕获错误（扩展坏了工作台照常可用）', () => {
  assert.match(appJs, /import\('\.\/(js\/)?features\/index\.mjs'\)/);
  assert.match(appJs, /\.catch\(\(err\) => console\.warn\('\[features\]/);
  assert.ok(!/^import .*features\/index\.mjs/m.test(appJs), '不得静态 import 扩展');
});

test('featureApi v1 暴露冻结清单里的全部方法', () => {
  const m = appJs.match(/const featureApi = Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  assert.ok(m, '找不到 featureApi');
  for (const k of ['version', 'getDoc', 'renderBlocks', 'renderArticle', 'getAssetsById', 'addToolbarAction', 'onBeforeCopy', 'onDocChange', 'selectBlock', 'toast', 'confirm', 'setDoc']) {
    assert.match(m[1], new RegExp(`\\n  ${k}:`), `缺少 ${k}`);
  }
});

test('复制前钩子：返回 false 取消复制、出错不阻塞复制', () => {
  const i = appJs.indexOf('async function copyFullArticle');
  const body = appJs.slice(i, appJs.indexOf('function exportHtmlFile', i));
  assert.match(body, /for \(const hook of featureHooks\.beforeCopy\)/);
  assert.match(body, /=== false\) return;/);
  assert.match(body, /catch \(err\) \{\s*console\.warn\('\[features\] beforeCopy/);
});
