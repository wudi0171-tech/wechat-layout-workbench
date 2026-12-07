// InkPress · 排版工作台 — 前端模块 features-api.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { mergeComponentParams, renderArticleHtml, renderComponentHtml } from '../shared/engine.mjs';
import { $, cloneBlocks, dom, generateUid, markCanvasDirty, pushUndo, showConfirm, showToast, state } from './core.js';
import { extractArticleTitle, renderCanvas, renderCanvasSelectionOnly, renderInspector } from './canvas.js';
import { setMode } from './persistence.js';
import { switchView } from './views.js';

// ============================================================================
// 14. 功能扩展接口（public/js/features/index.mjs 为前端扩展聚合入口）
// 动态 import 隔离：扩展加载或安装失败只告警，不影响工作台本身。
// ============================================================================
export const featureHooks = { beforeCopy: [], docChange: [] };
export let featuresInstalled = false;

// 功能扩展注册的命令（⌘K 面板 / 首页工具条共用）
const featureCommands = [];

export function registerCommand(command) {
  if (!command || typeof command.run !== 'function' || !command.id) return;
  const exists = featureCommands.findIndex((c) => c.id === command.id);
  const entry = {
    id: String(command.id),
    label: String(command.label || command.id),
    hint: String(command.hint || ''),
    keywords: Array.isArray(command.keywords) ? command.keywords.map(String) : [],
    editorOnly: Boolean(command.editorOnly),
    run: command.run
  };
  if (exists >= 0) featureCommands[exists] = entry;
  else featureCommands.push(entry);
}

export function getFeatureCommands() {
  return featureCommands.slice();
}

export function notifyDocChange() {
  for (const cb of featureHooks.docChange) {
    try { cb(); } catch (err) { console.warn('[features] docChange 回调出错：', err); }
  }
}

export function renderBlockHtmlList(blocks, { mode = state.mode, forExport = true } = {}) {
  const ctx = { assetsById: state.allAssetsById, chapterIndex: state.chapterIndex, forExport, mode };
  return (blocks || []).map((b, idx) =>
    renderComponentHtml(state.componentsById.get(b.componentId), b.params, { ...ctx, uid: b.uid || `b${idx}` })
  );
}

export const featureApi = Object.freeze({
  version: 1,
  /** 当前文档（副本）：{ title, mode, blocks } */
  getDoc: () => ({ title: extractArticleTitle(state.blocks), mode: state.mode, blocks: cloneBlocks(state.blocks) }),
  /** UI v2（只增不改）：当前文稿 id（没有已保存文稿时为空串） */
  getDocId: () => state.currentDocId || '',
  /** 逐块渲染（与复制同一引擎）；返回 HTML 字符串数组，下标与 blocks 对应 */
  renderBlocks: (blocks, opts) => renderBlockHtmlList(blocks ?? state.blocks, opts),
  /** 整篇渲染 */
  renderArticle: (blocks, { mode = state.mode, forExport = true } = {}) =>
    renderArticleHtml(blocks ?? state.blocks, state.componentsById, { assetsById: state.allAssetsById, chapterIndex: state.chapterIndex, forExport, mode }),
  getAssetsById: () => state.allAssetsById,
  /** 顶栏按钮，插在「一键复制全文」左侧；返回按钮元素 */
  addToolbarAction: ({ id, label, title = '', onClick }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ghost-btn compact-btn';
    if (id) btn.id = id;
    btn.textContent = label;
    if (title) btn.title = title;
    btn.addEventListener('click', (e) => onClick?.(e));
    // UI v2：编辑器专属操作统一落在顶栏的上下文操作区，首页/文稿页不显示
    const host = dom.editorContextActions || dom.copyAllBtn?.parentElement;
    if (host) host.insertBefore(btn, dom.copyAllBtn || null);
    return btn;
  },
  /** UI v2（只增不改）：注册 ⌘K 命令与首页可复用动作 */
  addCommand: (command) => registerCommand(command),
  getCommands: () => getFeatureCommands(),
  /** UI v2：最近一次体检结果（首页「继续写作」徽章使用） */
  setLintSummary: (summary) => {
    if (!summary?.docId) return;
    state.lastLintSummary = {
      docId: summary.docId,
      errors: Number(summary.errors) || 0,
      warns: Number(summary.warns) || 0,
      at: Number(summary.at) || Date.now()
    };
  },
  getLintSummary: (docId) => (state.lastLintSummary?.docId === docId ? state.lastLintSummary : null),
  /** 复制前钩子：fn({ blocks, mode }) → false 取消复制（可返回 Promise） */
  onBeforeCopy: (fn) => { featureHooks.beforeCopy.push(fn); },
  /** 画布内容变化（增删改块、换肤、撤销等） */
  onDocChange: (fn) => { featureHooks.docChange.push(fn); },
  /** 选中并滚动到第 index 块（体检定位用） */
  selectBlock: (index) => {
    const b = state.blocks[index];
    if (!b) return false;
    if (state.activeView !== 'editor') switchView('editor', { fromRoute: true });
    state.selectedUid = b.uid;
    renderCanvasSelectionOnly();
    renderInspector();
    dom.canvasBlocks.querySelector(`.canvas-block[data-uid="${CSS.escape(b.uid)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return true;
  },
  /**
   * v1.1（2026-11-25，只增不改）：用给定内容替换画布，可撤销。
   * { blocks, mode?, themeId? } → true；blocks 不是数组时返回 false、不改画布。
   * 块 uid 一律重新生成（避免与画布或模板重复）；标题由块内容决定（与 getDoc 一致），不单独传。
   * 不弹确认框：需要确认请先调用 app.confirm。
   */
  setDoc: ({ blocks, mode, themeId } = {}) => {
    if (!Array.isArray(blocks)) return false;
    pushUndo();
    state.blocks = blocks
      .filter((b) => b && typeof b.componentId === 'string')
      .map((b) => ({
        uid: generateUid(),
        componentId: b.componentId,
        params: mergeComponentParams(state.componentsById.get(b.componentId), b.params || {})
      }));
    state.lastSkin = null;
    if (typeof themeId === 'string' && (state.templates || []).some((t) => t.id === themeId)) {
      state.lastTemplate = themeId;
      if (dom.templateSelect) dom.templateSelect.value = themeId;
    }
    if (mode && state.modes.includes(mode)) setMode(mode, { dirty: false });
    state.selectedUid = state.blocks[0]?.uid || null;
    if (state.activeView !== 'editor') switchView('editor', { fromRoute: true });
    renderCanvas();
    renderInspector();
    markCanvasDirty();
    return true;
  },
  toast: (message, variant) => showToast(message, variant),
  confirm: (opts) => showConfirm(opts),
});

export function installFeatures() {
  if (featuresInstalled) return;
  featuresInstalled = true;
  import('./features/index.mjs')
    .then((m) => (typeof m.install === 'function' ? m.install(featureApi) : null))
    .catch((err) => console.warn('[features] 扩展加载失败，工作台照常可用：', err));
}
