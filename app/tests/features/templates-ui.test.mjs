// B3 我的模板 UI 契约：featureApi 挂载、API 地址、无 innerHTML/Node 依赖。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const featuresDir = path.join(repoRoot, 'app', 'public', 'js', 'features');
const aggregator = fs.readFileSync(path.join(featuresDir, 'index.mjs'), 'utf8');
const ui = fs.readFileSync(path.join(featuresDir, 'templates', 'index.mjs'), 'utf8');

test('聚合入口 install 挂载我的模板', () => {
  assert.match(aggregator, /installTemplates\s*\(/);
  assert.match(aggregator, /from '\.\/templates\/index\.mjs'/);
});

test('我的模板 UI：featureApi + 模板/文稿接口（UI v2：入口改为 addCommand，不再占顶栏）', () => {
  for (const api of ['addCommand', 'getDoc', 'toast', 'confirm']) {
    assert.ok(ui.includes(`app.${api}`), `缺少 app.${api}`);
  }
  assert.ok(!ui.includes('addToolbarAction'), 'UI v2：我的模板不应再挂顶栏按钮');
  assert.match(ui, /export function openMyTemplates\s*\(/);
  assert.ok(ui.includes("'/api/features/templates'"));
  assert.ok(ui.includes("'/api/docs'"));
  assert.ok(!ui.includes("'/api/archive'"), '我的模板不应再调用旧存档接口');
  assert.match(ui, /export function installTemplates\s*\(/);
});

test('我的模板 UI：不依赖 Node、不写 innerHTML、样式由 JS 注入', () => {
  assert.equal(/from 'node:|require\(|process\./.test(ui), false);
  assert.equal(/\.innerHTML\s*=/.test(ui), false, '文案只能用 textContent');
  assert.equal(/window\.prompt\s*\(/.test(ui), false, '重命名用行内输入框');
  assert.match(ui, /createElement\('style'\)/);
  assert.match(ui, /textContent/);
  assert.ok(ui.includes('replaceChildren'));
  assert.equal(ui.includes('styles.css'), false);
});

test('我的模板面板在确认框之下（z-index < 工作台 modal 的 60）', () => {
  const m = /\.qtpl-overlay\{[^}]*z-index:\s*(\d+)/.exec(ui);
  assert.ok(m, '找不到 .qtpl-overlay');
  assert.ok(Number(m[1]) < 60, '面板不能盖住 app.confirm 的 modal-backdrop（z-index 60）');
});