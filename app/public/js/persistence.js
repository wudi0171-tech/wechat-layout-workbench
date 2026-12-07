// InkPress · 排版工作台 — 前端模块 persistence.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { TYPOGRAPHY_TIERS, WHITESPACE_TIERS, mergeComponentParams, setRenderGlobals } from '../shared/engine.mjs';
import { SKIN_PRESETS, applySkinToParams as applySkinToParamsPure } from '../shared/themes.mjs';
import { $, apiFetch, dom, formatRelativeTime, generateUid, markCanvasDirty, pushUndo, showConfirm, showToast, state, throttledAutoSave } from './core.js';
import { initCurrentDoc, syncCurrentDoc } from './documents.js';
import { renderCategoryTabs, renderComponentList, renderLayerTabs } from './library.js';
import { renderCanvas, renderInspector } from './canvas.js';
import { fillCollectionSelects, renderAssetGrid, renderCollectionList } from './assets.js';
import { renderAutoFormatPreview, renderAutoFormatStyles } from './autoformat-view.js';
import { installFeatures } from './features-api.js';

// ============================================================================
// 9. 状态保存/载入、模板套用、数据刷新
// ============================================================================

export function renderSaveStatus() {
  const btn = dom.saveStateBtn;
  if (!btn) return;
  const status = state.saveStatus || { state: 'saved', at: state.lastSavedAt };
  btn.dataset.state = status.state;
  const textEl = dom.saveStatusText || btn.querySelector('#save-status-text') || btn;
  if (status.state === 'error') {
    textEl.textContent = '保存失败 · 重试';
    btn.title = '最近一次保存失败，点击重试 (Ctrl+S)';
    return;
  }
  if (status.state === 'saving') {
    textEl.textContent = '保存中…';
    btn.title = '正在保存到当前文稿';
    return;
  }
  const when = state.lastSavedAt ? formatRelativeTime(state.lastSavedAt) : '';
  textEl.textContent = when ? `已保存 · ${when}` : '已保存';
  btn.title = '保存状态；点击立即保存 (Ctrl+S)';
}

export function updateToolbarButtons() {
  dom.undoBtn.disabled = state.undoStack.length === 0;
  if (dom.redoBtn) dom.redoBtn.disabled = state.redoStack.length === 0;
  dom.clearCanvasBtn.disabled = state.blocks.length === 0;
  renderSaveStatus();
}

export function setTemplateSelectValue(value) {
  const select = dom.templateSelect;
  if (!select) return;
  const options = [...select.options];
  const index = value ? options.findIndex((opt) => opt.value === value) : 0;
  // 赋值不存在的模板 id 会把 selectedIndex 变成 -1（下拉框显示空白），统一回退到占位项
  select.selectedIndex = index >= 0 ? index : 0;
}

export function renderTemplateSelect() {
  dom.templateSelect.innerHTML = '<option value="">套用整篇模板…</option>';
  for (const tpl of state.templates || []) {
    const opt = document.createElement('option');
    opt.value = tpl.id;
    opt.textContent = tpl.style ? `${tpl.name} · ${tpl.style}` : tpl.name;
    dom.templateSelect.appendChild(opt);
  }
  setTemplateSelectValue('');
}

export function applyTemplate(templateId) {
  const tpl = state.templates.find((t) => t.id === templateId);
  if (!tpl) return;

  const doApply = () => {
    pushUndo();
    state.lastSkin = null;
    state.lastTemplate = templateId;
    state.blocks = (tpl.blocks || []).map((b) => {
      const comp = state.componentsById.get(b.componentId);
      return {
        uid: generateUid(),
        componentId: b.componentId,
        params: mergeComponentParams(comp, b.params || {})
      };
    });
    state.selectedUid = state.blocks[0]?.uid || null;
    renderCanvas();
    renderInspector();
    markCanvasDirty();
    dom.canvasBlocks.classList.remove('canvas-swap');
    void dom.canvasBlocks.offsetWidth;
    dom.canvasBlocks.classList.add('canvas-swap');
    showToast(`已套用模板「${tpl.name}」`, 'success');
  };

  if (state.blocks.length > 0) {
    showConfirm({
      title: '套用整篇模板',
      message: `套用「${tpl.name}」将替换当前画布内容（替换后仍可通过撤销恢复），是否继续？`,
      confirmText: '替换画布',
      onConfirm: doApply
    });
  } else {
    doApply();
  }
  dom.templateSelect.value = templateId;
}

let saveChain = Promise.resolve();

export function saveStateToServer(options = {}) {
  const run = saveChain.then(() => doSaveStateToServer(options), () => doSaveStateToServer(options));
  saveChain = run.then(() => {}, () => {});
  return run;
}

async function doSaveStateToServer({ silent = false, skipDoc = false } = {}) {
  throttledAutoSave.cancel();
  if (!state.bootstrapped) return true;
  state.saveStatus = { state: 'saving', at: Date.now() };
  renderSaveStatus();
  if (!silent) {
    dom.saveStateBtn.disabled = true;
  }
  try {
    await apiFetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        blocks: state.blocks,
        mode: state.mode,
        layout: state.layout,
        lastTemplate: state.lastTemplate,
        currentDocId: state.currentDocId || ''
      })
    });
    // M2：同时写进当前文稿（没有就新建一篇）
    if (!skipDoc) await syncCurrentDoc();
    state.dirty = false;
    state.lastSavedAt = Date.now();
    state.saveStatus = { state: 'saved', at: state.lastSavedAt };
    updateToolbarButtons();
    if (!silent) {
      showToast(state.currentDocId ? `已保存「${state.currentDocTitle || '未命名文章'}」` : '画布已保存', 'success');
    }
    return true;
  } catch (err) {
    state.saveStatus = { state: 'error', at: Date.now() };
    renderSaveStatus();
    if (silent) {
      console.warn('自动保存画布失败:', err);
    } else {
      showToast(`保存失败：${err.message}`, 'error');
    }
    return false;
  } finally {
    if (!silent) {
      dom.saveStateBtn.disabled = false;
    }
  }
}

/**
 * 离页 / 切换文稿前的强制落盘：取消防抖计时器并等待一次真实保存。
 * 返回 true 表示已保存（或无需保存），false 表示保存失败。
 */
export async function flushSave({ force = false } = {}) {
  throttledAutoSave.cancel();
  if (!state.bootstrapped) return true;
  if (!force && !state.dirty && state.saveStatus.state !== 'error') return true;
  return saveStateToServer({ silent: true });
}

export async function loadStateFromServer({ silent = false } = {}) {
  try {
    const data = await apiFetch('/api/state');
    if (data && Array.isArray(data.blocks)) {
      if (!silent && state.blocks.length > 0) pushUndo();
      state.blocks = data.blocks.map((b) => {
        const comp = state.componentsById.get(b.componentId);
        return {
          uid: b.uid || generateUid(),
          componentId: b.componentId,
          params: mergeComponentParams(comp, b.params || {})
        };
      });
      if (data.mode && state.modes.includes(data.mode)) {
        setMode(data.mode, { dirty: false });
      }
      if (data.layout) {
        state.layout = sanitizeLayout(data.layout);
        setRenderGlobals(state.layout);
        applyLayoutControls();
      }
      if (data.lastTemplate) {
        state.lastTemplate = data.lastTemplate;
        setTemplateSelectValue(data.lastTemplate);
      }
      state.selectedUid = state.blocks[0]?.uid || null;
      state.dirty = false;
      renderCanvas();
      renderInspector();
      updateToolbarButtons();
      if (!silent) showToast('已载入服务端保存的画布', 'success');
    }
  } catch (err) {
    if (!silent) showToast(`载入失败：${err.message}`, 'error');
  }
}

export function sanitizeLayout(raw) {
  const l = raw || {};
  return {
    density: TYPOGRAPHY_TIERS[l.density] ? l.density : 'B',
    whitespace: WHITESPACE_TIERS[l.whitespace] ? l.whitespace : 'standard',
    darkPreview: !!l.darkPreview
  };
}

export function applyLayoutControls() {
  dom.densitySelect.value = state.layout.density;
  dom.whitespaceSelect.value = state.layout.whitespace;
  dom.afDensitySelect.value = state.layout.density;
  dom.afWhitespaceSelect.value = state.layout.whitespace;
  dom.darkPreviewBtn.setAttribute('aria-pressed', String(state.layout.darkPreview));
  dom.darkPreviewBtn.classList.toggle('is-active', state.layout.darkPreview);
  dom.deviceFrame.classList.toggle('dark-sim', state.layout.darkPreview);
}

/* 六语义色槽一键换肤：预设与换肤规则已移到 /shared/themes.mjs（A2）；这里只把当前皮肤 state.lastSkin 传进去 */
export function applySkinToParams(comp, params) {
  return applySkinToParamsPure(comp, params, state.lastSkin);
}

export function applySkin(presetId, target = 'canvas') {
  const preset = SKIN_PRESETS.find((p) => p.id === presetId);
  const source = target === 'af' ? state.af.blocks : state.blocks;
  if (!preset || source.length === 0) {
    showToast(target === 'af' ? '请先生成排版再换肤' : '画布为空，请先加入组件再换肤', 'error');
    return;
  }
  if (target === 'canvas') pushUndo();
  state.lastSkin = preset.slots;
  let touched = 0;
  const mapped = source.map((b) => {
    const comp = state.componentsById.get(b.componentId);
    if (!comp) return b;
    const params = applySkinToParams(comp, b.params);
    if (params !== b.params) touched += 1;
    return { ...b, params };
  });
  if (target === 'af') {
    state.af.blocks = mapped;
    renderAutoFormatPreview();
  } else {
    state.blocks = mapped;
    markCanvasDirty();
    renderCanvas();
  }
  renderComponentList();
  renderInspector();
  showToast(`已换肤「${preset.name}」· ${touched} 块${target === 'canvas' ? '，可撤销' : ''}`, 'success');
}

export function setLayout(patch, { rerender = true } = {}) {
  state.layout = sanitizeLayout({ ...state.layout, ...patch });
  setRenderGlobals(state.layout);
  applyLayoutControls();
  if (rerender) {
    renderCanvas();
    renderComponentList();
    renderAutoFormatPreview();
  }
  saveStateToServer({ silent: true });
}

export function setMode(mode, { dirty = true } = {}) {
  const changed = state.mode !== mode;
  state.mode = mode;
  dom.modeWechatBtn.classList.toggle('is-active', mode === 'wechat');
  dom.modeWechatBtn.setAttribute('aria-selected', mode === 'wechat' ? 'true' : 'false');
  dom.modeXhsBtn.classList.toggle('is-active', mode === 'xhs');
  dom.modeXhsBtn.setAttribute('aria-selected', mode === 'xhs' ? 'true' : 'false');
  renderCanvas();
  if (dirty && changed) {
    markCanvasDirty();
  }
}

export async function refreshFolders() {
  const data = await apiFetch('/api/collections');
  state.collections = data.collections || [];
  renderCollectionList();
  fillCollectionSelects();
}

export async function refreshAssets() {
  const params = new URLSearchParams();
  if (state.assetFilters.collection) params.set('collection', state.assetFilters.collection);
  if (state.assetFilters.q) params.set('q', state.assetFilters.q);
  if (state.assetFilters.type) params.set('type', state.assetFilters.type);

  const query = params.toString();
  const data = await apiFetch(`/api/assets${query ? `?${query}` : ''}`);
  state.galleryAssets = data.assets || [];
  for (const asset of state.galleryAssets) {
    state.allAssetsById.set(asset.id, asset);
  }
  renderAssetGrid();
}

export async function bootstrap() {
  dom.globalErrorBanner.hidden = true;
  try {
    const boot = await apiFetch('/api/bootstrap');

    if (boot.brand) {
      state.brand = { ...state.brand, ...boot.brand };
      const fullName = state.brand.name || 'InkPress · 排版工作台';
      dom.brandName.textContent = fullName.split('·')[0].trim() || fullName;
      dom.brandName.title = `${fullName} · 回到首页`;
      const rootStyle = document.documentElement.style;
      if (state.brand.primary) rootStyle.setProperty('--brand-primary', state.brand.primary);
      if (state.brand.paper) rootStyle.setProperty('--brand-paper', state.brand.paper);
      if (state.brand.cream) rootStyle.setProperty('--brand-cream', state.brand.cream);
      if (state.brand.ink) rootStyle.setProperty('--brand-ink', state.brand.ink);
    }

    state.categories = boot.categories || [];
    state.chapterIndex = boot.chapterIndex || [];
    state.templates = boot.templates || [];
    state.modes = boot.modes || ['wechat', 'xhs'];
    state.components = (boot.components || []).map((comp) => {
      // 若为章节序号组件且后端 chapterIndex 有定制风格名称，同步下拉选项
      if (comp.resolve?.kind === 'chapter' && state.chapterIndex.length > 0) {
        const styleKey = comp.resolve.styleParam || 'style';
        const dynamicOpts = state.chapterIndex.map((c) => ({
          value: c.id || c.name,
          label: c.name || c.id
        }));
        const nextParams = (comp.params || []).map((p) =>
          p.key === styleKey
            ? {
                ...p,
                options: dynamicOpts,
                default:
                  dynamicOpts.find((o) => o.value === p.default || o.label === p.default)?.value ||
                  dynamicOpts[0]?.value ||
                  p.default
              }
            : p
        );
        return { ...comp, params: nextParams };
      }
      return comp;
    });

    state.componentsById = new Map(state.components.map((c) => [c.id, c]));

    // 首屏并行拉取全量素材索引、目录树、已保存画布与文稿摘要（每篇仅前 6 块，避免下拉全文）
    if (window.innerWidth <= 980) {
      dom.workspace.classList.add('is-left-collapsed', 'is-right-collapsed');
      dom.toggleLeftBtn.setAttribute('aria-pressed', 'false');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
      state.inspectorVisible = false;
      dom.inspectorPane.classList.add('is-hidden');
      dom.toggleInspectorBtn.setAttribute('aria-pressed', 'false');
    } else if (window.innerWidth <= 1640 && state.inspectorVisible) {
      dom.workspace.classList.add('is-right-collapsed');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
    }
    const [foldersData, allAssetsData, savedState, docsData] = await Promise.all([
      apiFetch('/api/collections'),
      apiFetch('/api/assets'),
      apiFetch('/api/state').catch(() => null),
      apiFetch('/api/docs?preview=6').catch(() => ({ docs: [] }))
    ]);

    state.collections = foldersData.collections || [];
    state.galleryAssets = allAssetsData.assets || [];
    state.allAssetsById = new Map(state.galleryAssets.map((a) => [a.id, a]));
    state.archives = Array.isArray(docsData?.docs) ? docsData.docs : [];

    if (savedState && Array.isArray(savedState.blocks)) {
      state.blocks = savedState.blocks.map((b) => {
        const comp = state.componentsById.get(b.componentId);
        return {
          uid: b.uid || generateUid(),
          componentId: b.componentId,
          params: mergeComponentParams(comp, b.params || {})
        };
      });
      if (savedState.mode && state.modes.includes(savedState.mode)) {
        state.mode = savedState.mode;
      }
      if (savedState.layout) {
        state.layout = sanitizeLayout(savedState.layout);
      }
      if (savedState.lastTemplate) {
        state.lastTemplate = savedState.lastTemplate;
      }
      state.selectedUid = state.blocks[0]?.uid || null;
    }
    await initCurrentDoc(savedState?.currentDocId || '');

    setRenderGlobals(state.layout);
    applyLayoutControls();
    renderCategoryTabs();
    renderLayerTabs();
    renderComponentList();
    renderTemplateSelect();
    setTemplateSelectValue(state.lastTemplate || '');
    renderCollectionList();
    fillCollectionSelects();
    renderAssetGrid();
    setMode(state.mode, { dirty: false });
    state.bootstrapped = true;
    renderInspector();
    updateToolbarButtons();
    renderAutoFormatStyles();
    dom.afAccentColor.value = state.af.accentColor;
    dom.afAccentText.value = state.af.accentColor;
    installFeatures();
  } catch (err) {
    dom.globalErrorText.textContent = `无法连接工作台后端：${err.message}`;
    dom.globalErrorBanner.hidden = false;
    dom.componentList.innerHTML = '<div class="state-box">等待后端接口 /api/bootstrap 就绪后加载组件。</div>';
    dom.assetGrid.innerHTML = '<div class="state-box">等待后端接口 /api/assets 就绪后加载素材。</div>';
    renderCanvas();
    renderAutoFormatStyles();
  }
}
