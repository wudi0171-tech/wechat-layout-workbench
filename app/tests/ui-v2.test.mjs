// UI v2 回归：hash 路由 / 顶栏上下文 / 首页结构 / Shadow DOM 缩略图 / 命令面板快捷键隔离 /
// home-summary 与回收站接口（真实起服务，PORT=0 + 临时 DATA_DIR）。
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..');
const pub = path.join(appDir, 'public');
const fixtureDir = path.join(here, 'fixtures', 'data');
const read = (...p) => fs.readFileSync(path.join(pub, ...p), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const js = (f) => read('js', f);
const css = (f) => fs.readFileSync(path.join(pub, 'css', f), 'utf8');
const CSS_FILES = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'views-home.css', 'views-docs.css', 'views-editor.css', 'drawer.css'];
const styles = CSS_FILES.map(css).join('\n');

// ---------------------------------------------------------------- 源码契约

test('hash 路由：唯一入口 switchView，支持 #/ #/home #/docs #/editor/#id，旧名映射', () => {
  const v = js('views.js');
  assert.match(v, /export async function switchView/);
  assert.match(v, /function parseHash/);
  assert.match(v, /seg === 'home'/);
  assert.match(v, /seg === 'docs' \|\| seg === 'archive'/);
  assert.match(v, /seg === 'editor' \|\| seg === 'workbench'/);
  assert.match(v, /#\/editor\/\$\{docId\}/);
  assert.match(v, /window\.addEventListener\('hashchange'/);
  assert.match(v, /history\.replaceState/);
});

test('离页保护：切换首页/文稿前提交原位编辑并 flushSave，失败时确认', () => {
  const v = js('views.js');
  assert.match(v, /async function guardLeaveEditor\(\)/);
  assert.match(v, /isInlineEditorOpen\(\)\) closeInlineEditor\(\{ commit: true \}\)/);
  assert.match(v, /await flushSave\(\)/);
  assert.match(v, /confirmAsync\(\{/);
  assert.match(v, /保存失败，仍要离开/);
});

test('顶栏上下文：体检/复制只在编辑器显示；首页/文稿只显示导入与新建', () => {
  const actions = html.slice(html.indexOf('id="topbar-new-actions"'), html.indexOf('</header>'));
  assert.match(actions, /id="editor-context-actions" hidden/);
  const editorBlock = actions.slice(actions.indexOf('id="editor-context-actions"'));
  assert.match(editorBlock, /id="copy-all-btn"/);
  assert.match(styles, /\.topbar-context\[hidden\]\s*\{\s*display: none;/);
  const v = js('views.js');
  assert.match(v, /dom\.editorContextActions\.hidden = view !== 'editor'/);
  assert.match(v, /dom\.topbarNewActions\.hidden = view === 'editor'/);
});

test('首页 A–E 区结构齐全；拖放导入走 FileReader 并打开导入抽屉', () => {
  for (const id of ['home-hello', 'home-date', 'home-date-month', 'home-date-day', 'home-date-week', 'home-date-year', 'home-continue-card', 'home-photo', 'home-photo-real', 'home-proof', 'home-import-tile', 'home-gallery-tile', 'home-my-templates-tile', 'home-blank-btn', 'home-recent-grid', 'home-tool-assets', 'home-tool-components', 'home-tool-lint', 'home-tool-preview', 'home-tool-shortcuts']) {
    assert.ok(html.includes(`id="${id}"`), `缺少 #${id}`);
  }
  const home = js('home.js');
  assert.match(home, /new FileReader\(\)/);
  assert.match(home, /reader\.readAsText\(file\)/);
  assert.match(home, /\['md', 'markdown', 'txt'\]/);
  assert.match(home, /openImportDrawer\(\)/);
  assert.match(home, /runAutoFormat\(\{ silent: true \}\)/);
  assert.match(home, /home-summary\?limit=7/);
  assert.match(home, /createDocSpecimen/);
  assert.match(home, /home-specimen-more/);
  assert.match(styles, /home-proof/);
  assert.match(styles, /home-specimen-more/);
});

test('缩略图：Shadow DOM 隔离 + inert/aria-hidden + ResizeObserver/IntersectionObserver + 暂停 SMIL', () => {
  const t = js('thumbnail.js');
  assert.match(t, /attachShadow\(\{ mode: 'open' \}\)/);
  assert.match(t, /setAttribute\('inert', ''\)/);
  assert.match(t, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(t, /new ResizeObserver/);
  assert.match(t, /new IntersectionObserver/);
  assert.match(t, /--thumb-scale/);
  assert.match(t, /pauseAnimations\(\)/);
  assert.match(t, /loading = 'lazy'/);
  assert.match(t, /:host \{\s*all: initial;/);
});

test('缩略图生命周期：dispose 断开观察器并释放动画宿主，重建前先清理', () => {
  const t = js('thumbnail.js');
  assert.match(t, /export function disposeThumbnails\(container\)/);
  assert.match(t, /frame\.__thumbDispose = \(\) =>/);
  assert.match(t, /frame\.__thumbResize\?\.disconnect\(\)/);
  assert.match(t, /observer\?\.unobserve\(host\)/);
  assert.match(t, /animatedHosts\.delete\(host\)/);
  assert.match(t, /host\.__thumbRender = null/);
  assert.match(js('home.js'), /disposeThumbnails\(proof\);\s*proof\.innerHTML = ''/);
  assert.match(js('home.js'), /disposeThumbnails\(grid\);\s*grid\.innerHTML = ''/);
  assert.match(js('archive.js'), /disposeThumbnails\(dom\.archiveGrid\);\s*dom\.archiveGrid\.innerHTML = ''/);
  assert.match(js('gallery.js'), /disposeThumbnails\(grid\);\s*grid\.innerHTML = ''/);
  assert.match(js('gallery.js'), /export function closeTemplateGallery\(\)[\s\S]*?disposeThumbnails\(dom\.tplGalleryGrid\)/);
});

test('暗色外壳已移除：仅保留亮色画廊暖白外壳', () => {
  assert.ok(!html.includes('id="theme-toggle-btn"'), '顶栏不应包含暗色切换按钮');
  assert.ok(!html.includes('studio-shell-theme'), 'index.html 不应包含暗色恢复内联脚本');
  assert.ok(!fs.existsSync(path.join(pub, 'js', 'theme.js')), 'theme.js 应已删除');
  assert.ok(!styles.includes('data-shell-theme="dark"'), 'CSS 不应残留暗色外壳规则');
});

test('文稿 API 收敛：列表与操作走 /api/docs，首屏只取 6 块预览并兼容认领', () => {
  const a = js('archive.js');
  assert.ok(!a.includes('/api/archive'), 'archive.js 不应再调用旧存档接口');
  assert.ok(a.includes('/api/docs?preview=6'));
  assert.match(a, /apiFetch\('\/api\/docs', \{/);
  assert.match(a, /apiFetch\(`\/api\/docs\/\$\{encodeURIComponent\(archive\.id\)\}`/);
  const ps = js('persistence.js');
  assert.ok(!ps.includes('/api/archive'), 'persistence.js 不应再调用旧存档接口');
  assert.match(ps, /apiFetch\('\/api\/docs\?preview=6'\)/);
  assert.match(ps, /state\.archives = Array\.isArray\(docsData\?\.docs\)/);
  const docs = js('documents.js');
  assert.match(docs, /async function adoptMatchingDoc\(\)/);
  assert.match(docs, /Number\(a\.blockCount\) !== state\.blocks\.length/);
  assert.match(docs, /a\.previewBlocks\.slice\(0, previewCount\)/);
});

test('⌘K 面板：分区 + 上下文提示 + 输入框原生快捷键放行', () => {
  const p = js('command-palette.js');
  assert.match(p, /最近文稿/);
  assert.match(p, /常用动作/);
  assert.match(p, /将打开当前文稿/);
  assert.match(p, /e\.key === 'ArrowDown'/);
  assert.match(p, /e\.key === 'ArrowUp'/);
  assert.match(p, /e\.key === 'Enter'/);
  assert.match(p, /e\.key === 'Escape'/);
  assert.ok(!/preventDefault\(\);[\s\S]{0,40}ctrlKey/.test(p.match(/cmdkInput\.addEventListener\('keydown'[\s\S]*?\n  \}\);/)?.[0] || ''), '面板内不得拦截输入框快捷键');
  const e = js('events/keyboard.js');
  assert.match(e, /if \(isPaletteOpen\(\)\) return; \/\/ 面板打开时：不拦截输入框原生快捷键/);
  assert.match(html, /id="command-palette"/);
  assert.match(html, /id="cmdk-input"/);
});

test('编辑器外壳：标题胶囊菜单收纳低频动作；保存态三态可重试', () => {
  for (const id of ['doc-menu-rename', 'doc-menu-new', 'doc-menu-duplicate', 'doc-menu-history', 'save-status-text', 'redo-btn', 'template-gallery-btn']) {
    assert.ok(html.includes(`id="${id}"`), `缺少 #${id}`);
  }
  const ps = js('persistence.js');
  assert.match(ps, /保存失败 · 重试/);
  assert.match(ps, /state\.saveStatus = \{ state: 'saving'/);
  assert.match(ps, /state\.saveStatus = \{ state: 'error'/);
  assert.match(ps, /export async function flushSave/);
  const docs = js('documents.js');
  assert.match(docs, /export function promptRenameCurrentDoc/);
  assert.match(docs, /export function duplicateCurrentDoc/);
});

test('文稿页：双视图 + 回收站 UI + 三接口路径安全', () => {
  for (const id of ['docs-sort-select', 'docs-view-grid', 'docs-view-list', 'docs-trash-toggle', 'docs-trash-panel', 'docs-trash-list']) {
    assert.ok(html.includes(`id="${id}"`), `缺少 #${id}`);
  }
  const a = js('archive.js');
  assert.match(a, /data-docs-mode/);
  assert.match(a, /data-docs-view/);
  assert.match(a, /\/api\/features\/trash/);
  assert.match(a, /\/restore/);
  const trash = fs.readFileSync(path.join(appDir, 'server', 'routes', 'features', 'trash.mjs'), 'utf8');
  assert.match(trash, /path\.basename\(name\) !== name/);
  assert.match(trash, /FILE_RE/);
  assert.match(trash, /send\(res, 400/);
});

// ---------------------------------------------------------------- 真实服务

let child, base, dataDir;

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-uiv2-'));
  for (const f of ['state.json', 'archives.json', 'assets.json']) {
    fs.copyFileSync(path.join(fixtureDir, f), path.join(dataDir, f));
  }
  child = spawn(process.execPath, [path.join(appDir, 'server.mjs')], {
    cwd: appDir,
    env: { ...process.env, PORT: '0', DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务 60s 内未启动：\n' + log)), 60000);
    const onData = (d) => {
      log += d.toString();
      const m = log.match(/http:\/\/localhost:(\d+)/);
      if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}`); }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (d) => { log += d.toString(); });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`服务提前退出 code=${code}\n${log}`)); });
  });
});

after(() => {
  child?.kill();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

const api = async (method, p, body) => {
  const res = await fetch(base + p, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text() };
};

test('API：home-summary 返回最近文稿；最多 6 个预览块；排序按 updatedAt', async () => {
  const r = await api('GET', '/api/features/home-summary?limit=7');
  assert.equal(r.status, 200);
  assert.ok(r.body.total >= 6);
  assert.ok(r.body.docs.length <= 7);
  for (const doc of r.body.docs) {
    assert.ok(doc.id && typeof doc.title === 'string');
    assert.ok(Array.isArray(doc.previewBlocks));
    assert.ok(doc.previewBlocks.length <= 6, 'previewBlocks 最多 6 块');
    assert.ok(doc.previewBlocks.every((b) => typeof b.componentId === 'string'));
  }
  for (let i = 1; i < r.body.docs.length; i += 1) {
    assert.ok(r.body.docs[i - 1].updatedAt >= r.body.docs[i].updatedAt, '按 updatedAt 倒序');
  }
});

test('API：home-summary 只带前 6 块（8 块文稿），limit 被限制在 1..20', async () => {
  const blocks = Array.from({ length: 8 }, (_, i) => ({ uid: `b${i}`, componentId: 'body-paragraph', params: { content: `第 ${i + 1} 段` } }));
  const created = await api('POST', '/api/docs', { title: '八块测试', mode: 'wechat', themeId: 'liubai', blocks });
  assert.equal(created.status, 200);
  const id = created.body.doc.id;
  const one = await api('GET', '/api/features/home-summary?limit=1');
  assert.equal(one.body.docs.length, 1);
  assert.equal(one.body.docs[0].id, id);
  assert.equal(one.body.docs[0].blockCount, 8);
  assert.equal(one.body.docs[0].previewBlocks.length, 6);
  const previewed = await api('GET', '/api/docs?preview=6');
  const listed = previewed.body.docs.find((d) => d.id === id);
  assert.ok(listed);
  assert.equal(listed.blockCount, 8);
  assert.equal(listed.previewBlocks.length, 6);
  assert.ok(!('blocks' in listed), 'preview 响应不得携带完整 blocks');
  const huge = await api('GET', '/api/features/home-summary?limit=999');
  assert.ok(huge.body.docs.length <= 20);
  const bad = await api('GET', '/api/features/home-summary?limit=abc');
  assert.equal(bad.status, 200);
  const deleted = await api('DELETE', `/api/docs/${id}`);
  assert.equal(deleted.status, 200);
});

test('API：回收站完整闭环（列出 → 恢复 → 再删 → 彻底删除）', async () => {
  const created = await api('POST', '/api/docs', {
    title: '回收站测试',
    mode: 'wechat',
    blocks: [{ uid: 'x1', componentId: 'body-paragraph', params: { content: '可恢复' } }]
  });
  const id = created.body.doc.id;
  assert.equal((await api('DELETE', `/api/docs/${id}`)).status, 200);
  assert.equal((await api('GET', `/api/docs/${id}`)).status, 404);

  const list1 = await api('GET', '/api/features/trash');
  const entry = list1.body.files.find((f) => f.id === id);
  assert.ok(entry, '回收站应列出刚删除的文件');
  assert.match(entry.file, /^[\w-]+\.\d+\.json$/);

  const restored = await api('POST', `/api/features/trash/${encodeURIComponent(entry.file)}/restore`);
  assert.equal(restored.status, 200);
  assert.equal((await api('GET', `/api/docs/${id}`)).status, 200);

  assert.equal((await api('DELETE', `/api/docs/${id}`)).status, 200);
  const list2 = await api('GET', '/api/features/trash');
  const entry2 = list2.body.files.find((f) => f.id === id);
  assert.ok(entry2);
  assert.equal((await api('DELETE', `/api/features/trash/${encodeURIComponent(entry2.file)}`)).status, 200);
  const list3 = await api('GET', '/api/features/trash');
  assert.ok(!list3.body.files.some((f) => f.id === id));
  assert.equal((await api('DELETE', `/api/features/trash/${encodeURIComponent(entry2.file)}`)).status, 404);
});

test('API：删除返回回收站文件名；撤销恢复保持 id/source/layout，回收站归零', async () => {
  const layout = { density: 'B', whitespace: 'standard', darkPreview: false };
  const created = await api('POST', '/api/docs', {
    title: '撤销恢复测试',
    mode: 'xhs',
    themeId: 'liubai',
    layout,
    source: '# 原文\n\n需要保留的原文',
    blocks: [{ uid: 'undo1', componentId: 'body-paragraph', params: { content: '撤销后仍在' } }]
  });
  assert.equal(created.status, 200);
  const id = created.body.doc.id;
  const before = (await api('GET', `/api/docs/${id}`)).body.doc;

  const deleted = await api('DELETE', `/api/docs/${id}`);
  assert.equal(deleted.status, 200);
  assert.match(deleted.body.trashFile, new RegExp(`^${id}\\.\\d+\\.json$`));
  assert.equal((await api('GET', `/api/docs/${id}`)).status, 404);

  const trash = await api('GET', '/api/features/trash');
  assert.ok(trash.body.files.some((f) => f.file === deleted.body.trashFile && f.id === id));

  const restored = await api('POST', `/api/features/trash/${encodeURIComponent(deleted.body.trashFile)}/restore`);
  assert.equal(restored.status, 200);
  const after = (await api('GET', `/api/docs/${id}`)).body.doc;
  assert.equal(after.id, id);
  assert.equal(after.source, before.source);
  assert.deepEqual(after.layout, layout);
  assert.equal(after.themeId, 'liubai');
  assert.deepEqual(after.blocks, before.blocks);

  const trashAfter = await api('GET', '/api/features/trash');
  assert.ok(!trashAfter.body.files.some((f) => f.id === id), '恢复后回收站不应残留该文稿');
});

test('API：回收站 :file 路径穿越一律 400（编码斜杠与反斜杠）', async () => {
  const attempts = [
    ['POST', '/api/features/trash/..%2Fstate.json/restore'],
    ['POST', '/api/features/trash/%2e%2e%2fstate.json/restore'],
    ['POST', '/api/features/trash/..%5Cstate.json/restore'],
    ['DELETE', '/api/features/trash/..%2Fstate.json'],
    ['DELETE', '/api/features/trash/%2e%2e%5cstate.json']
  ];
  for (const [method, p] of attempts) {
    const r = await api(method, p);
    assert.equal(r.status, 400, `${method} ${p} 应返回 400`);
  }
  assert.equal((await api('POST', '/api/features/trash/notatrashfile.json/restore')).status, 400);
});