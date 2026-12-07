// 黄金快照回归：重构后的渲染输出必须与改造前逐字节一致。
// 运行：node --test "app/tests/**/*.test.mjs"
// 引擎来源：存在 ../shared/engine.mjs 就用它（A1 之后），否则用改造前冻结的 golden-legacy-engine.mjs。
// 刻意更新快照时：node app/tests/golden.test.mjs --update（会改写 golden.json，务必在 devlog 说明原因）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const goldenPath = path.join(here, 'golden.json');
const sharedEngine = path.join(here, '..', 'shared', 'engine.mjs');
const enginePath = fs.existsSync(sharedEngine) ? sharedEngine : path.join(here, 'golden-legacy-engine.mjs');

const { renderArticleHtml } = await import(pathToFileURL(enginePath).href);
const { aiComponents: components, templates } = await import(pathToFileURL(path.join(here, '..', 'lib', 'ai-library.mjs')).href);

const byId = new Map(components.map((c) => [c.id, c]));
const ctx = () => ({ assetsById: new Map(), chapterIndex: [], dataUriMap: new Map(), forExport: true });

// 与生成快照时完全相同的用例集合：模板 x 2 模式、组件默认参数 x 2 模式、组件变体 x wechat
function buildCases() {
  const out = {};
  for (const t of templates) {
    const blocks = t.blocks.map((b, i) => ({ uid: 'g' + i, componentId: b.componentId, params: b.params || {} }));
    for (const mode of ['wechat', 'xhs']) out[`templates/${t.id}.${mode}.html`] = renderArticleHtml(blocks, byId, { ...ctx(), mode });
  }
  for (const c of components) {
    for (const mode of ['wechat', 'xhs']) {
      out[`components/${c.id}.${mode}.html`] = renderArticleHtml([{ uid: 'g0', componentId: c.id, params: {} }], byId, { ...ctx(), mode });
    }
    for (const v of c.variants || []) {
      out[`variants/${c.id}__${v.id}.wechat.html`] = renderArticleHtml([{ uid: 'g0', componentId: c.id, params: v.params || {} }], byId, { ...ctx(), mode: 'wechat' });
    }
  }
  return out;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

if (process.argv.includes('--update')) {
  const html = buildCases();
  const keys = Object.keys(html).sort();
  const g = {
    meta: { generatedAt: new Date().toISOString().slice(0, 10), engine: path.relative(here, enginePath), count: keys.length },
    sha256: Object.fromEntries(keys.map((k) => [k, sha(html[k])])),
    html: Object.fromEntries(keys.map((k) => [k, html[k]])),
  };
  fs.writeFileSync(goldenPath, JSON.stringify(g, null, 0));
  console.log(`golden.json 已更新：${keys.length} 项`);
  process.exit(0);
}

const golden = JSON.parse(fs.readFileSync(goldenPath, 'utf8'));
const actual = buildCases();

test('快照用例集合与基线一致（没有多、没有少）', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(golden.html).sort());
});

test('基线自身完整（html 与 sha256 对得上）', () => {
  for (const [k, h] of Object.entries(golden.sha256)) assert.equal(sha(golden.html[k]), h, k);
});

test('渲染输出与改造前逐字节一致', () => {
  const bad = [];
  for (const [k, expected] of Object.entries(golden.html)) if (actual[k] !== expected) bad.push(k);
  assert.equal(bad.length, 0, `${bad.length} 项不一致：${bad.slice(0, 8).join(', ')}`);
});

test('渲染是确定性的（同输入两次输出相同）', () => {
  const again = buildCases();
  for (const k of Object.keys(actual)) assert.equal(again[k], actual[k], k);
});
