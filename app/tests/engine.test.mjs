// A1 契约：同构引擎可被 Node 直接 import、不依赖 DOM / Node 内置模块、与改造前逐字一致。
// 渲染输出是否逐字节一致由 golden.test.mjs / m0b.test.mjs 负责（两者已自动改用 shared/engine.mjs）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as engine from '../shared/engine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// 只比较文字，不比较换行符：冻结副本沿用 app.js 的 CRLF，engine.mjs 为 LF
const readText = (...p) => fs.readFileSync(path.join(here, ...p), 'utf8').replace(/\r\n/g, '\n');
const src = readText('..', 'shared', 'engine.mjs');
const legacy = readText('golden-legacy-engine.mjs');
// A7 之后前端拆成 public/app.js + public/js/*.js：这里把它们拼起来当作「前端源码」检查
const jsDir = path.join(here, '..', 'public', 'js');
const appJs = [readText('..', 'public', 'app.js'), ...fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort().map((f) => readText('..', 'public', 'js', f))].join('\n');

test('引擎正文与改造前冻结副本逐字相同（只加了文件头注释和尾部导出）', () => {
  assert.ok(src.includes(legacy), 'shared/engine.mjs 不再包含原 §1 全文');
});

test('引擎不依赖浏览器或 Node 专有对象（两端都能跑）', () => {
  const code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const word of ['document', 'window', 'localStorage', 'fetch(', 'Buffer', 'process.', 'require(', "from 'node:"]) {
    assert.ok(!code.includes(word), `引擎里出现了 ${word}`);
  }
  assert.ok(!/^import\s/m.test(code), '引擎不应 import 任何模块');
});

test('引擎导出前端用到的全部函数', () => {
  for (const name of ['escapeHtml', 'sanitizeColor', 'resolveRawImage', 'resolveImageSource', 'mergeComponentParams',
    'setRenderGlobals', 'renderComponentHtml', 'renderArticleHtml', 'TYPOGRAPHY_TIERS', 'WHITESPACE_TIERS']) {
    assert.ok(name in engine, `缺少导出 ${name}`);
  }
});

test('前端不再自带引擎实现，只从 /shared/engine.mjs 导入', () => {
  assert.match(appJs, /from '(\.\.?\/)+shared\/engine\.mjs'/);
  for (const fn of ['function renderComponentHtml', 'function renderArticleHtml', 'function mergeComponentParams', 'function escapeHtml']) {
    assert.ok(!appJs.includes(fn), `app.js 仍有 ${fn}`);
  }
});

test('前端导入的名字都确实由引擎导出', () => {
  const all = [...appJs.matchAll(/import\s*\{([^}]+)\}\s*from '(?:\.\.?\/)+shared\/engine\.mjs'/g)];
  assert.ok(all.length > 0);
  for (const m of all) {
    const names = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean);
    for (const n of names) assert.ok(n in engine, `引擎没有导出 ${n}`);
  }
});
