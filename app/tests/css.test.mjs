// M4 / UI v2 回归：样式表拆分后的结构完好（花括号成对、全 LF、动画都有定义、无 @layer）。
// 「改版前后渲染一致」由浏览器逐元素比对 computed style 验证（见 README.md），这里锁结构。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, '..', 'public');
const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/css\/([\w-]+)\.css[^"]*"/g)].map((m) => m[1]);

const ORDER = ['tokens', 'base', 'layout', 'components', 'views-home', 'views-docs', 'views-editor', 'drawer'];
const files = ORDER.map((name) => ({ name, file: path.join(pub, 'css', `${name}.css`) }));

test('index.html：CSS 按固定顺序引入 8 个文件，零构建', () => {
  assert.deepEqual(links, ORDER);
  for (const { file } of files) assert.ok(fs.existsSync(file), `缺少 ${path.basename(file)}`);
  assert.ok(!fs.existsSync(path.join(pub, 'styles.css')), '旧 styles.css 应已删除');
});

test('CSS：全量为 LF（不再出现 \\r\\r\\n），花括号成对，不使用 @layer', () => {
  for (const { name, file } of files) {
    const raw = fs.readFileSync(file, 'utf8');
    assert.ok(!raw.includes('\r'), `${name}.css 存在 CR 换行`);
    const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    let depth = 0;
    for (const c of css) {
      if (c === '{') depth += 1;
      if (c === '}') depth -= 1;
      assert.ok(depth >= 0, `${name}.css 出现多余的 }`);
    }
    assert.equal(depth, 0, `${name}.css 花括号未闭合`);
    assert.ok(!/@layer\b/.test(css), `${name}.css 不得使用 @layer`);
  }
});

test('CSS：动画都有 @keyframes 定义，定义的都有人用', () => {
  const css = files.map(({ file }) => fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  const used = new Set();
  for (const m of css.matchAll(/animation(?:-name)?\s*:([^;}]+)/g)) {
    for (const name of defined) if (new RegExp(`\\b${name}\\b`).test(m[1])) used.add(name);
  }
  const js = fs.readdirSync(path.join(pub, 'js')).filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(path.join(pub, 'js', f), 'utf8')).join('\n');
  for (const name of defined) if (js.includes(name)) used.add(name);
  assert.deepEqual([...defined].filter((n) => !used.has(n)), [], '有定义但没人用的动画');
  for (const m of css.matchAll(/animation\s*:\s*([\w-]+)/g)) {
    if (['none', 'inherit', 'initial', 'unset'].includes(m[1])) continue;
    assert.ok(defined.has(m[1]), `动画 ${m[1]} 没有定义`);
  }
});

test('设计令牌 v2：画廊暖白 / 对比度 / 聚焦 / 层级齐全，漂移光晕已移除', () => {
  const tokens = fs.readFileSync(path.join(pub, 'css', 'tokens.css'), 'utf8');
  assert.match(tokens, /--c-bg:\s*#f6f5f2/);
  assert.match(tokens, /--c-text-3:\s*#6e6d68/);
  assert.match(tokens, /--studio-muted:\s*var\(--c-text-3\)/);
  const layout = fs.readFileSync(path.join(pub, 'css', 'layout.css'), 'utf8');
  assert.doesNotMatch(layout, /--studio-muted:\s*#/, 'layout.css 不得用低对比度字面色覆盖 --studio-muted');
  assert.doesNotMatch(layout, /--ease-apple:\s*cubic-bezier/, 'layout.css 不得重复定义 --ease-apple');
  assert.match(tokens, /--c-accent:\s*var\(--brand-primary,\s*#4f7a33\)/);
  for (const token of ['--r-sm', '--r-md', '--r-lg', '--r-xl', '--e1', '--e2', '--e3', '--t-fast', '--t-base', '--t-slow', '--z-sticky', '--z-drawer', '--z-modal', '--z-toast']) {
    assert.ok(tokens.includes(`${token}:`), `缺少令牌 ${token}`);
  }
  const all = files.map(({ file }) => fs.readFileSync(file, 'utf8')).join('\n');
  assert.ok(!all.includes('ambient-drift'), '漂移光晕应已移除');
  for (const token of ['--e1', '--e2', '--e3']) {
    const decl = tokens.match(new RegExp(`${token}:[^;]+;`))?.[0] || '';
    assert.ok(!decl.includes('inset'), `${token} 不应包含 inset 高光`);
  }
  const base = fs.readFileSync(path.join(pub, 'css', 'base.css'), 'utf8');
  assert.match(base, /:focus-visible\s*\{\s*outline: 2px solid var\(--c-accent\)/);
});

test('旧的总览页 / 旧存档样式不再残留', () => {
  const css = files.map(({ file }) => fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  for (const cls of ['overview-hero', 'overview-stats', 'entry-card', 'recent-strip', 'stat-value', 'topbar-divider', 'asset-submeta']) {
    assert.ok(!new RegExp(`\\.${cls}\\b`).test(css), `仍有 .${cls}`);
  }
  for (const cls of ['archive-container', 'archive-header-actions', 'archive-grid', 'archive-card-actions', 'archive-empty-card']) {
    assert.ok(!new RegExp(`\\.${cls}\\b`).test(css), `旧存档样式 .${cls} 应已被新文稿页取代`);
  }
});