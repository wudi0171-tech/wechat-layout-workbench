// InkPress · 排版工作台 — 前端模块 core.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { mergeComponentParams, resolveImageSource, resolveRawImage } from '../shared/engine.mjs';
import { renderComponentList } from './library.js';
import { renderCanvas, renderInspector } from './canvas.js';
import { saveStateToServer, updateToolbarButtons } from './persistence.js';
import { notifyDocChange } from './features-api.js';

// ============================================================================
// 2. 应用状态与工具函数
// ============================================================================

export const state = {
  brand: {
    name: 'InkPress · 排版工作台',
    primary: '#5e8e3e',
    paper: '#f5f2ea',
    cream: '#fbfaf6',
    ink: '#30332e'
  },
  categories: [],
  components: [],
  componentsById: new Map(),
  templates: [],
  chapterIndex: [],
  modes: ['wechat', 'xhs'],

  // 左侧浏览状态
  activeCategoryId: 'all',
  activeLayerId: 'all',
  libCustomParams: new Map(), // componentId -> params
  expandedLibEditor: new Set(),

  // 画布状态
  mode: 'wechat',
  layout: { density: 'B', whitespace: 'standard', darkPreview: false },
  lastSkin: null,
  lastTemplate: '',
  // 当前文稿（M2 · C2，见 documents.js）
  currentDocId: null,
  currentDocTitle: '',
  currentDocAutoTitle: true,
  currentDocSource: '',
  blocks: [],
  selectedUid: null,
  undoStack: [],
  redoStack: [],
  inspectorVisible: true,
  dirty: false,
  bootstrapped: false,
  lastSavedAt: null,
  saveStatus: { state: 'saved', at: null },

  // 右侧素材库状态
  collections: [],
  allAssetsById: new Map(),
  galleryAssets: [],
  assetFilters: {
    collection: '',
    q: '',
    type: ''
  },

  // 一级视图与路由
  activeView: 'home', // UI v2：默认落地首页；无 hash 时由 views.js 决定
  route: { view: 'home', docId: '' },
  archives: [],
  archiveSearch: '',
  overviewAnimatedOnce: false,

  // 文稿页与首页数据
  docsFilters: { mode: '', sort: 'updated', view: 'grid' },
  homeData: null,
  homeFetchedAt: 0,
  trash: { open: false, files: [] },
  lastLintSummary: null,

  // 一键排版状态
  af: {
    styleId: 'minimal-editorial',
    mode: 'wechat',
    accentColor: '#262626',
    blocks: [],
    title: '',
    wordCount: 0
  },

  // 缓存与弹窗
  dataUriCache: new Map(),
  activeAssetModalId: null,
  pendingUploadFiles: [],
  confirmCallback: null,
  confirmOnCancel: null,
  archiveTitleSubmitCallback: null
};

export const dom = {};

export function $(id) {
  return document.getElementById(id);
}

export function generateUid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `blk_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (!num) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function cloneBlocks(blocks) {
  return JSON.parse(JSON.stringify(blocks || []));
}

export let lastUndoPushTime = 0;
export function pushUndo(coalesceMs = 0) {
  const now = Date.now();
  if (coalesceMs > 0 && now - lastUndoPushTime < coalesceMs && state.undoStack.length > 0) {
    return;
  }
  lastUndoPushTime = now;
  state.undoStack.push({
    blocks: cloneBlocks(state.blocks),
    selectedUid: state.selectedUid,
    lastSkin: state.lastSkin
  });
  state.redoStack = [];
  if (state.undoStack.length > 40) {
    state.undoStack.shift();
  }
  updateToolbarButtons();
}

export function throttle(fn, waitMs = 2000) {
  let lastExecTime = 0;
  let trailingTimer = null;

  const throttled = function (...args) {
    const now = Date.now();
    const remaining = waitMs - (now - lastExecTime);

    if (remaining <= 0) {
      if (trailingTimer) {
        clearTimeout(trailingTimer);
        trailingTimer = null;
      }
      lastExecTime = now;
      fn.apply(this, args);
    } else if (!trailingTimer) {
      trailingTimer = setTimeout(() => {
        lastExecTime = Date.now();
        trailingTimer = null;
        fn.apply(this, args);
      }, remaining);
    }
  };

  throttled.cancel = () => {
    if (trailingTimer) {
      clearTimeout(trailingTimer);
      trailingTimer = null;
    }
  };

  return throttled;
}

export const throttledAutoSave = throttle(() => {
  saveStateToServer({ silent: true });
}, 2000);

export function markCanvasDirty() {
  state.dirty = true;
  if (state.bootstrapped) {
    state.saveStatus = { state: 'saving', at: Date.now() };
  }
  updateToolbarButtons();
  notifyDocChange();
  if (state.bootstrapped) {
    throttledAutoSave();
  }
}

function applyHistorySnapshot(snapshot) {
  state.blocks = snapshot.blocks;
  state.selectedUid = snapshot.selectedUid;
  state.lastSkin = snapshot.lastSkin ?? null;
  renderCanvas();
  renderComponentList();
  renderInspector();
  markCanvasDirty();
}

export function undo() {
  if (state.undoStack.length === 0) return;
  state.redoStack.push({
    blocks: cloneBlocks(state.blocks),
    selectedUid: state.selectedUid,
    lastSkin: state.lastSkin
  });
  applyHistorySnapshot(state.undoStack.pop());
  showToast('已撤销上一步操作');
}

export function redo() {
  if (state.redoStack.length === 0) return;
  state.undoStack.push({
    blocks: cloneBlocks(state.blocks),
    selectedUid: state.selectedUid,
    lastSkin: state.lastSkin
  });
  applyHistorySnapshot(state.redoStack.pop());
  showToast('已重做');
}

/** 相对时间：给保存状态、文稿卡提供「2 分钟前」这类文案 */
export function formatRelativeTime(ts, { futureSafe = true } = {}) {
  const time = Number(ts) || 0;
  if (!time) return '刚刚';
  const diff = Date.now() - time;
  if (futureSafe && diff < 0) return '刚刚';
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 7 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / 86400000)} 天前`;
  const d = new Date(time);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export function showToast(message, variant = 'default', options = {}) {
  const { actionText = '', onAction = null, duration = actionText ? 5200 : 2800 } = options;
  const item = document.createElement('div');
  item.className = `toast-item${variant === 'success' ? ' is-success' : variant === 'error' ? ' is-error' : ''}`;

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  item.appendChild(textSpan);

  let timer = null;
  if (actionText && typeof onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = actionText;
    actionBtn.addEventListener('click', () => {
      if (timer) clearTimeout(timer);
      item.remove();
      onAction();
    });
    item.appendChild(actionBtn);
  }

  dom.toastRegion.innerHTML = '';
  dom.toastRegion.appendChild(item);
  timer = setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), 150);
  }, duration);
}

export function showConfirm({ title = '确认操作', message, confirmText = '确认', cancelText = '取消', onConfirm, onCancel }) {
  dom.confirmTitle.textContent = title;
  dom.confirmMessage.textContent = message;
  dom.confirmOkBtn.textContent = confirmText;
  dom.confirmCancelBtn.textContent = cancelText;
  state.confirmCallback = onConfirm;
  state.confirmOnCancel = onCancel;
  dom.confirmModal.hidden = false;
  dom.confirmOkBtn.focus();
}

/** cancelled=true 表示用户取消 / 关闭（默认）；确认按钮要显式传 false */
export function closeConfirm({ cancelled = true } = {}) {
  dom.confirmModal.hidden = true;
  const cancelCb = cancelled ? state.confirmOnCancel : null;
  state.confirmCallback = null;
  state.confirmOnCancel = null;
  if (typeof cancelCb === 'function') cancelCb();
}

/** Promise 版确认框：true=确认，false=取消 */
export function confirmAsync(options) {
  return new Promise((resolve) => {
    showConfirm({
      ...options,
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false)
    });
  });
}

// ============================================================================
// 3. 网络请求层（严格同源 fetch）
// ============================================================================

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, options);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let errDetail = `请求失败 (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const errBody = await res.json();
        if (errBody?.error || errBody?.message) {
          errDetail = errBody.error || errBody.message;
        }
      } catch {
        // ignore JSON parse error
      }
    }
    throw new Error(errDetail);
  }
  if (!contentType.includes('application/json')) {
    throw new Error('接口未返回 JSON 数据，请确认后端服务已正常挂载');
  }
  return res.json();
}

export async function assetUrlToDataUri(url) {
  if (!url) return '';
  if (url.startsWith('data:')) return url;
  if (state.dataUriCache.has(url)) {
    return state.dataUriCache.get(url);
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`无法读取素材图片: ${url}`);
  }
  const blob = await res.blob();
  const dataUri = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('图片编码失败'));
    reader.readAsDataURL(blob);
  });
  state.dataUriCache.set(url, dataUri);
  return dataUri;
}

export async function buildEmbeddedDataUriMap(blocks) {
  const urls = new Set();
  for (const block of blocks) {
    const comp = state.componentsById.get(block.componentId);
    if (!comp) continue;
    const params = mergeComponentParams(comp, block.params);
    const ctx = { assetsById: state.allAssetsById, chapterIndex: state.chapterIndex };
    const url = resolveImageSource(comp, params, ctx);
    if (url && !url.startsWith('data:')) urls.add(url);
    for (const def of comp.params || []) {
      if (def.type === 'image' && def.key !== 'image') {
        const u = resolveRawImage(params[def.key], ctx);
        if (u && !u.startsWith('data:')) urls.add(u);
      }
    }
  }

  const dataUriMap = new Map();
  const tasks = Array.from(urls).map(async (url) => {
    try {
      const uri = await assetUrlToDataUri(url);
      if (uri) dataUriMap.set(url, uri);
    } catch (err) {
      console.warn('转换 data URI 失败，保留原始路径兜底:', url, err);
    }
  });
  await Promise.all(tasks);
  return dataUriMap;
}
