// M2 回归：文稿模型 / 导入抽屉 / 原位编辑。
// 浏览器交互（自动保存、切换文稿、抽屉、双击改字）需要本机实测；这里锁住结构契约与可纯函数测试的部分。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, '..', 'public');
const read = (...p) => fs.readFileSync(path.join(pub, ...p), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const js = (f) => read('js', f);

test('index.html：一级视图为「首页 / 文稿 / 编辑器」，默认首页；导入抽屉存在', () => {
  const tabs = [...html.matchAll(/class="nav-tab[^"]*"\s+data-view="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['home', 'docs', 'editor']);
  const panels = [...html.matchAll(/data-view-panel="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(panels.sort(), ['docs', 'editor', 'home']);
  assert.match(html, /<section id="view-home" class="app-view view-home" data-view-panel="home"/);
  assert.match(html, /<section id="view-editor" class="app-view view-editor" data-view-panel="editor" hidden/);
  assert.match(html, /<div id="import-drawer" class="import-drawer" hidden role="dialog"/);
  for (const id of ['af-input', 'af-style-grid', 'af-preview-blocks', 'af-send-workbench-btn', 'af-archive-btn', 'af-copy-btn', 'current-doc-label', 'current-doc-title-text']) {
    assert.ok(html.includes(`id="${id}"`), `缺少 #${id}`);
  }
});

test('index.html：标签成对（div / section / aside / button）', () => {
  for (const t of ['div', 'section', 'aside', 'main', 'button', 'header', 'nav']) {
    assert.equal((html.match(new RegExp(`<${t}\\b`, 'g')) || []).length, (html.match(new RegExp(`</${t}>`, 'g')) || []).length, t);
  }
});

test('cacheDom 引用的每个 id 都在 index.html 里', () => {
  const ev = js('events/dom-cache.js');
  const body = ev.slice(ev.indexOf('export function cacheDom'), ev.indexOf('\n}\n', ev.indexOf('export function cacheDom')));
  const ids = [...body.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 80);
  const missing = ids.filter((id) => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
});

test('events 按职责拆分：入口只聚合，缓存/布局/素材/键盘/应用壳各归其位', () => {
  const aggregator = js('events.js');
  assert.match(aggregator, /export \{ cacheDom \} from '\.\/events\/dom-cache\.js'/);
  for (const binder of ['bindLayoutEvents', 'bindAssetEvents', 'bindKeyboardEvents', 'bindAppEvents']) {
    assert.match(aggregator, new RegExp(`import \\{ ${binder} \\}`));
    assert.match(aggregator, new RegExp(`${binder}\\(\\);`));
  }
  assert.match(js('events/layout.js'), /export function closeDocMenu/);
  assert.match(js('events/keyboard.js'), /import \{ closeDocMenu \} from '\.\/layout\.js'/);
  assert.match(js('events/keyboard.js'), /document\.addEventListener\('keydown'/);
  assert.match(js('events/assets.js'), /export function bindAssetEvents/);
  assert.match(js('events/app.js'), /bindTemplateGallery\(\);/);
});

test('复制只走当前文稿：clipboard 不再读一键排版的第二份画布', () => {
  const cl = js('clipboard.js');
  const body = cl.slice(cl.indexOf('export async function copyFullArticle'), cl.indexOf('export async function exportHtmlFile'));
  assert.ok(!/state\.af\b/.test(body));
  assert.match(body, /const targetBlocks = state\.blocks;/);
});

test('自动保存同时写当前文稿；state.json 记 currentDocId；切换文稿前先存、之后清空撤销栈', () => {
  const ps = js('persistence.js');
  assert.match(ps, /async function doSaveStateToServer\(\{ silent = false, skipDoc = false \} = \{\}\)/);
  assert.match(ps, /currentDocId: state\.currentDocId \|\| ''/);
  assert.match(ps, /if \(!skipDoc\) await syncCurrentDoc\(\);/);
  assert.match(ps, /await initCurrentDoc\(savedState\?\.currentDocId \|\| ''\);/);
  const docs = js('documents.js');
  assert.ok(!/^import /m.test(js('inline-match.js')), 'inline-match.js 必须无依赖（Node 测试直接加载）');
  assert.match(docs, /async function flushThen\(fn\)\s*\{[\s\S]*?await flushSave\(\);/);
  assert.match(docs, /state\.undoStack = \[\];/);
  assert.match(docs, /syncChain = run\.catch/, '保存必须串行，避免重复新建');
});

test('旧入口映射：overview → 首页，archive → 文稿，workbench → 编辑器，autoformat → 编辑器 + 导入抽屉', () => {
  const v = js('views.js');
  assert.match(v, /if \(viewId === 'overview'\) return 'home';/);
  assert.match(v, /if \(viewId === 'archive'\) return 'docs';/);
  assert.match(v, /if \(viewId === 'workbench'\) return 'editor';/);
  assert.match(v, /if \(viewId === 'autoformat'\) \{[\s\S]*?openImportDrawer\(\);/);
});

// ---- 原位编辑：定位逻辑（用最小假 DOM 测纯逻辑） ----
const { findParamForElement } = await import(pathToFileURL(path.join(pub, 'js', 'inline-match.js')).href);

function fakeTree(spec, parent = null) {
  const node = { textContent: '', parentElement: parent, inSvg: spec.svg || parent?.inSvg || false, children: [] };
  node.closest = (sel) => (sel === 'svg' && node.inSvg ? node : null);
  node.children = (spec.children || []).map((c) => fakeTree(c, node));
  node.textContent = spec.text ?? node.children.map((c) => c.textContent).join('');
  return node;
}

test('原位编辑定位：子元素文字与参数完全一致时命中该参数', () => {
  const root = fakeTree({ children: [{ text: 'VOL. 1' }, { text: '给今天留一页空白' }, { text: '缓慢观察，认真记录。' }] });
  const comp = { params: [{ key: 'kicker', type: 'text' }, { key: 'title', type: 'text' }, { key: 'subtitle', type: 'textarea' }] };
  const params = { kicker: 'VOL. 1', title: '给今天留一页空白', subtitle: '缓慢观察，\n认真记录。' };
  assert.equal(findParamForElement(root.children[1], root, comp, params).def.key, 'title');
  assert.equal(findParamForElement(root.children[2], root, comp, params).def.key, 'subtitle', '换行与空白不影响匹配');
});

test('原位编辑定位：==高亮== 标记被忽略；点到高亮片段时按包含关系命中', () => {
  const p = fakeTree({ children: [{ text: '慢一点，' }, { text: '日子' }, { text: '才追得上你。' }] });
  const root = fakeTree({ children: [] }); p.parentElement = root;
  const comp = { params: [{ key: 'content', type: 'textarea' }, { key: 'accentColor', type: 'color' }] };
  const params = { content: '慢一点，==日子==才追得上你。', accentColor: '#5e8e3e' };
  assert.equal(findParamForElement(p.children[1], root, comp, params).def.key, 'content');
  assert.equal(findParamForElement(p, root, comp, params).el, p);
});

test('原位编辑定位：SVG 内、非文字参数、空参数都不命中', () => {
  const root = fakeTree({ children: [{ svg: true, text: '点我' }] });
  const comp = { params: [{ key: 'label', type: 'text' }] };
  assert.equal(findParamForElement(root.children[0], root, comp, { label: '点我' }), null);
  const root2 = fakeTree({ children: [{ text: '#5e8e3e' }] });
  assert.equal(findParamForElement(root2.children[0], root2, { params: [{ key: 'c', type: 'color' }] }, { c: '#5e8e3e' }), null);
  assert.equal(findParamForElement(root2.children[0], root2, { params: [{ key: 't', type: 'text' }] }, { t: '' }), null);
});

test('原位编辑浮层：实底不透视且编辑期间隐藏原元素，避免文字重叠显影', () => {
  const componentsCss = read('css', 'components.css');
  const rule = componentsCss.match(/\.inline-editor\s*\{[\s\S]*?\}/)?.[0] || '';
  assert.ok(rule, '缺少 .inline-editor 样式');
  assert.ok(!/background\s*:\s*var\(--c-surface\)/.test(rule), '.inline-editor 不得使用半透明的 --c-surface');
  assert.match(rule, /background\s*:\s*var\(--c-paper,\s*#ffffff\)/);
  const ie = js('inline-edit.js');
  assert.match(ie, /el\.style\.visibility\s*=\s*'hidden'/);
  assert.match(ie, /targetEl\.style\.visibility\s*=\s*prevVisibility/);
  assert.match(ie, /resolveOpaqueBackground/);
});
