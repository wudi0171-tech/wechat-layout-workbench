// InkPress · 排版工作台 — 视图路由（UI v2，2026-11-26）
//
// 唯一入口 switchView(viewId)：旧入口 overview / archive / workbench / autoformat 全部保留并映射。
// Hash 路由：#/ 或 #/home 首页 · #/docs 文稿 · #/editor 当前文稿 · #/editor/<docId> 指定文稿。
// 离页保护：从编辑器切走前提交原位编辑并 flushSave，保存失败时先确认。
import { AUTO_FORMAT_STYLES } from '../shared/autoformat.mjs';
import { confirmAsync, dom, showToast, state } from './core.js';
import { flushSave } from './persistence.js';
import { closeInlineEditor, isInlineEditorOpen } from './inline-edit.js';
import { openImportDrawer } from './autoformat-view.js';
import { openDocument } from './documents.js';

const HASH_VIEWS = new Set(['home', 'docs', 'editor']);
const DOC_ID_RE = /^[\w-]{1,64}$/;

let applyingHash = false;
let routingReady = false;
let currentApply = 0;

export function normalizeViewId(viewId) {
  if (viewId === 'overview') return 'home';
  if (viewId === 'archive') return 'docs';
  if (viewId === 'workbench') return 'editor';
  return viewId;
}

export function parseHash(hash = window.location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  if (!raw) return { view: 'home', docId: '', openImport: false };
  const [seg, id] = raw.split('/');
  if (seg === 'home' || seg === 'index') return { view: 'home', docId: '', openImport: false };
  if (seg === 'docs' || seg === 'archive') return { view: 'docs', docId: '', openImport: false };
  if (seg === 'editor' || seg === 'workbench') {
    return { view: 'editor', docId: id && DOC_ID_RE.test(id) ? id : '', openImport: false };
  }
  if (seg === 'autoformat') return { view: 'editor', docId: '', openImport: true };
  return { view: 'home', docId: '', openImport: false };
}

function hashFor(view, docId = '') {
  if (view === 'home') return '#/';
  if (view === 'docs') return '#/docs';
  return docId ? `#/editor/${docId}` : '#/editor';
}

function writeHash(view, docId = '', { replace = false } = {}) {
  const next = hashFor(view, docId);
  if (window.location.hash === next) return;
  applyingHash = true;
  try {
    if (replace) window.history.replaceState(null, '', next);
    else window.location.hash = next;
  } finally {
    // hashchange 在赋值后异步触发；用一个微任务保持标记，随后恢复
    setTimeout(() => { applyingHash = false; }, 0);
  }
}

export function syncEditorHash() {
  if (!routingReady || state.activeView !== 'editor') return;
  writeHash('editor', state.currentDocId || '', { replace: true });
}

function announce(text) {
  if (dom.routeAnnouncer) dom.routeAnnouncer.textContent = text;
}

function setTabsAndPanels(view) {
  dom.navTabs.forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  dom.viewPanels.forEach((panel) => {
    const active = panel.dataset.viewPanel === view;
    panel.hidden = !active;
    panel.classList.toggle('is-view-active', active);
  });
  if (dom.appShell) dom.appShell.dataset.view = view;
  if (dom.editorContextActions) dom.editorContextActions.hidden = view !== 'editor';
  if (dom.topbarNewActions) dom.topbarNewActions.hidden = view === 'editor';
}

function focusViewHeading(view) {
  const target =
    view === 'home' ? dom.homeHello :
    view === 'docs' ? document.querySelector('#view-docs .docs-title') :
    null;
  if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
}

async function guardLeaveEditor() {
  if (state.activeView !== 'editor') return true;
  if (isInlineEditorOpen()) closeInlineEditor({ commit: true });
  const ok = await flushSave();
  if (ok) return true;
  return confirmAsync({
    title: '保存失败，仍要离开？',
    message: '最近一次保存没有成功。离开后，刚改的内容可能不会写入文稿，首页缩略图也会停留在旧版本。',
    confirmText: '仍然离开',
    cancelText: '留在这里'
  });
}

async function enterView(view) {
  if (view === 'home') {
    const { renderHome } = await import('./home.js');
    renderHome({ refresh: true });
  } else if (view === 'docs') {
    const { renderArchiveGrid, refreshArchives, refreshTrash } = await import('./archive.js');
    renderArchiveGrid();
    refreshArchives({ silent: true });
    refreshTrash({ silent: true });
  }
}

async function activateView(view, { writeHistory = true, focus = true } = {}) {
  state.activeView = view;
  state.route = { ...state.route, view };
  setTabsAndPanels(view);
  if (writeHistory) writeHash(view, state.currentDocId || '');
  announce(`已切换到${view === 'home' ? '首页' : view === 'docs' ? '文稿' : '编辑器'}`);
  if (focus) focusViewHeading(view);
  await enterView(view);
}

/**
 * 一级视图切换：所有旧调用（overview / archive / workbench / autoformat）继续可用。
 * 可选 { docId } 直接打开某篇；{ fromRoute: true } 由 hashchange 触发，不重复写 hash。
 */
export async function switchView(viewId, opts = {}) {
  if (viewId === 'autoformat') {
    const ok = await switchView('editor', opts);
    if (ok !== false) openImportDrawer();
    return ok;
  }
  const view = normalizeViewId(viewId);
  if (!HASH_VIEWS.has(view)) return false;

  if (view === 'editor' && opts.docId) {
    const ok = await openDocument(opts.docId, { skipSwitch: true, skipHash: true });
    if (!ok) return false;
    // openDocument 内部已载入画布；这里只做视图激活
  } else if (view !== 'editor' && state.activeView === 'editor' && !opts.fromRoute) {
    const ok = await guardLeaveEditor();
    if (!ok) return false;
  }

  await activateView(view, { writeHistory: !opts.fromRoute && !opts.skipHash });
  if (state.activeView === 'editor' && state.currentDocId && !opts.fromRoute) {
    writeHash('editor', state.currentDocId, { replace: true });
  }
  return true;
}

async function applyRouteFromLocation() {
  const applyId = ++currentApply;
  const route = parseHash();
  // 路由切换期间用户可能快速再次切换：只应用最后一次
  if (route.view !== 'editor' && state.activeView === 'editor') {
    const ok = await guardLeaveEditor();
    if (!ok) {
      if (applyId === currentApply) {
        window.history.replaceState(null, '', hashFor(state.activeView, state.currentDocId || ''));
      }
      return;
    }
  }
  if (applyId !== currentApply) return;

  if (route.view === 'editor' && route.docId && route.docId !== state.currentDocId) {
    const ok = await openDocument(route.docId, { skipSwitch: true, skipHash: true });
    if (!ok) {
      window.history.replaceState(null, '', hashFor('editor', state.currentDocId || ''));
      await activateView('editor', { writeHistory: false, focus: false });
      return;
    }
  }
  if (route.openImport) {
    await activateView('editor', { writeHistory: false, focus: false });
    openImportDrawer();
    return;
  }
  await activateView(route.view, { writeHistory: false, focus: true });
}

export function initRouter() {
  routingReady = true;
  window.addEventListener('hashchange', () => {
    if (applyingHash) return;
    applyRouteFromLocation();
  });
  applyRouteFromLocation().catch((err) => {
    console.warn('路由初始化失败，回到首页：', err);
    activateView('home', { writeHistory: true }).catch(() => {});
  });
}

/** 老代码里的 toArchive / 品牌点击：统一回首页或文稿页 */
export function goHome() {
  return switchView('home');
}

export function goDocs() {
  return switchView('docs');
}

export function renderOverview() {
  // M2 时代的总览页已并入首页；保留函数名以兼容旧调用。
  return import('./home.js').then(({ renderHome }) => renderHome({ refresh: false }));
}

export function formatArchiveDate(iso) {
  if (!iso) return '刚刚';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

export function getTemplateDisplayName(templateId) {
  if (!templateId || templateId === 'workbench') return '工作台手编';
  const af = AUTO_FORMAT_STYLES.find((s) => s.id === templateId);
  if (af) return af.name;
  if (Array.isArray(state.templates)) {
    const tpl = state.templates.find((t) => t.id === templateId);
    if (tpl) return tpl.name;
  }
  return templateId;
}

export { openImportDrawer, showToast };