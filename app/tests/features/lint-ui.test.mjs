// B1 体检 UI 契约：通过 featureApi v1 挂载，不碰 styles.css、不依赖 Node。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const featuresDir = path.join(repoRoot, 'app', 'public', 'js', 'features');
const aggregator = fs.readFileSync(path.join(featuresDir, 'index.mjs'), 'utf8');
const ui = fs.readFileSync(path.join(featuresDir, 'lint', 'index.mjs'), 'utf8');

test('聚合入口 install 挂载体检模块', () => {
  assert.match(aggregator, /export function install\s*\(/);
  assert.match(aggregator, /installLint\s*\(/);
  assert.match(aggregator, /from '\.\/lint\/index\.mjs'/);
});

test('体检 UI 只用冻结 featureApi，并从 /features 静态路由加载引擎', () => {
  for (const api of ['onBeforeCopy', 'addToolbarAction', 'selectBlock', 'toast']) {
    assert.ok(ui.includes(`app.${api}`), `缺少 app.${api}`);
  }
  assert.match(ui, /from '\/api\/features\/static\/lint\/index\.mjs'/);
  assert.match(ui, /export function installLint\s*\(/);
});

test('体检 UI 不依赖 Node、不写 innerHTML、样式由 JS 注入', () => {
  assert.equal(/from 'node:|require\(|process\./.test(ui), false);
  assert.equal(/\.innerHTML\s*=/.test(ui), false, '问题文案只能用 textContent');
  assert.match(ui, /createElement\('style'\)/);
  assert.match(ui, /textContent/);
  assert.equal(ui.includes('styles.css'), false);
});