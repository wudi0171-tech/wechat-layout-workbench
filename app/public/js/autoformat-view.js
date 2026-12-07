// InkPress · 排版工作台 — 前端模块 autoformat-view.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { escapeHtml, renderArticleHtml, renderComponentHtml } from '../shared/engine.mjs';
import { AF_SAMPLE_TEXT, AUTO_FORMAT_STYLES, createAutoFormat } from '../shared/autoformat.mjs';
import { $, buildEmbeddedDataUriMap, cloneBlocks, dom, generateUid, markCanvasDirty, pushUndo, showConfirm, showToast, state } from './core.js';
import { writeRichHtmlToClipboard } from './clipboard.js';
import { computeBlocksWordCount, extractArticleTitle, renderCanvas, renderInspector } from './canvas.js';
import { setMode } from './persistence.js';
import { switchView } from './views.js';
import { importAsNewDocument } from './documents.js';

// ============================================================================
// 12. 一键排版模块（8 套版式 + 纯文本智能解析 + 实时预览）
// ============================================================================

export function renderAutoFormatStyles() {
  if (!dom.afStyleGrid) return;
  dom.afStyleGrid.innerHTML = '';
  for (const s of AUTO_FORMAT_STYLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `af-style-card${state.af.styleId === s.id ? ' is-active' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', state.af.styleId === s.id ? 'true' : 'false');
    btn.innerHTML = `
      <span class="af-style-top">
        <span class="af-style-swatch" style="background-color: ${s.accentColor};"></span>
        <span class="af-style-name">${escapeHtml(s.name)}</span>
      </span>
      <span class="af-style-desc">${escapeHtml(s.desc)}</span>
    `;
    btn.addEventListener('click', () => {
      state.af.styleId = s.id;
      state.af.accentColor = s.accentColor;
      dom.afAccentColor.value = s.accentColor;
      dom.afAccentText.value = s.accentColor;
      renderAutoFormatStyles();
      if (dom.afInput.value.trim()) {
        runAutoFormat({ silent: true });
      }
    });
    dom.afStyleGrid.appendChild(btn);
  }
}

// 解析器已移到 /shared/autoformat.mjs（A2）；componentsById 用取值代理，保证 bootstrap 重建 Map 后仍取到最新组件表
export const parseAutoFormatText = createAutoFormat({
  componentsById: { get: (id) => state.componentsById.get(id) },
  uid: generateUid
});

export function parsePlainTextToBlocks(rawText, options = {}) {
  return parseAutoFormatText(rawText, options);
}
export function renderAutoFormatPreview() {
  const blocks = state.af.blocks || [];
  const preset = AUTO_FORMAT_STYLES.find((s) => s.id === state.af.styleId) || AUTO_FORMAT_STYLES[0];
  const hasBlocks = blocks.length > 0;

  dom.afSendWorkbenchBtn.disabled = !hasBlocks;
  dom.afArchiveBtn.disabled = !hasBlocks;
  dom.afCopyBtn.disabled = !hasBlocks;
  // 「替换当前文稿」只在当前文稿已有内容时才有意义
  dom.afCopyBtn.hidden = state.blocks.length === 0;

  dom.afMetaStyle.textContent = preset.name;
  dom.afDeviceFrame.classList.toggle('is-wechat', state.af.mode === 'wechat');
  dom.afDeviceFrame.classList.toggle('is-xhs', state.af.mode === 'xhs');
  dom.afPreviewHint.textContent =
    state.af.mode === 'xhs' ? '3:4 小红书笔记卡片流' : '微信安全内联样式';

  if (!hasBlocks) {
    dom.afMetaCounts.textContent = '0 块 · 0 字';
    dom.afPreviewTitle.textContent = '一键排版预览';
    dom.afPreviewBlocks.innerHTML =
      '<div class="state-box">在左侧粘贴文章文本并点击「一键生成排版」，即刻预览成稿效果。</div>';
    return;
  }

  const words = computeBlocksWordCount(blocks, state.af.mode);
  state.af.wordCount = words;
  state.af.title = extractArticleTitle(blocks, '一键排版文稿');
  dom.afMetaCounts.textContent = `${blocks.length} 块 · ${words} 字`;
  dom.afPreviewTitle.textContent = blocks[0]?.componentId === 'title-card' ? '一键排版预览' : state.af.title;

  dom.afPreviewBlocks.innerHTML = '';
  blocks.forEach((block, index) => {
    const comp = state.componentsById.get(block.componentId);
    const wrap = document.createElement('div');
    wrap.className = 'canvas-block af-preview-block';
    wrap.dataset.cardPage = `${index + 1} / ${blocks.length}`;
    const inner = document.createElement('div');
    inner.className = 'block-render-inner';
    inner.innerHTML = renderComponentHtml(comp, block.params, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      forExport: false,
      mode: state.af.mode
    });
    wrap.appendChild(inner);
    dom.afPreviewBlocks.appendChild(wrap);
  });
}

export function runAutoFormat({ silent = false } = {}) {
  const raw = dom.afInput.value;
  if (!raw.trim()) {
    if (!silent) showToast('请先粘贴或填入文章文本', 'error');
    return;
  }

  state.af.blocks = parsePlainTextToBlocks(raw, {
    styleId: state.af.styleId,
    accentColor: state.af.accentColor,
    detectTitle: dom.afOptTitle.checked,
    detectSubheadings: dom.afOptSubheadings.checked,
    detectQuotes: dom.afOptQuotes.checked,
    autoSignoff: dom.afOptSignoff.checked
  });

  renderAutoFormatPreview();
  if (!silent) {
    showToast(`已生成 ${state.af.blocks.length} 个排版组件块`, 'success');
  }
}

export function bindAutoFormatEvents() {
  dom.afFillSampleBtn?.addEventListener('click', () => {
    dom.afInput.value = AF_SAMPLE_TEXT;
    runAutoFormat();
  });

  dom.afGenerateBtn?.addEventListener('click', () => runAutoFormat({ silent: false }));

  [dom.afOptTitle, dom.afOptSubheadings, dom.afOptQuotes, dom.afOptSignoff].forEach((cb) => {
    cb?.addEventListener('change', () => {
      if (dom.afInput.value.trim()) runAutoFormat({ silent: true });
    });
  });

  dom.afAccentColor?.addEventListener('input', (e) => {
    state.af.accentColor = e.target.value;
    dom.afAccentText.value = e.target.value;
    if (dom.afInput.value.trim()) runAutoFormat({ silent: true });
  });

  dom.afAccentText?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      state.af.accentColor = val;
      dom.afAccentColor.value = val;
      if (dom.afInput.value.trim()) runAutoFormat({ silent: true });
    }
  });

  [dom.afModeWechat, dom.afModeXhs].forEach((btn) => {
    btn?.addEventListener('click', () => {
      setAfMode(btn.dataset.afMode || 'wechat');
      renderAutoFormatPreview();
    });
  });

  // ---- M2 · C1：生成结果写进文稿（不再有独立的复制 / 存档入口） ----
  const freshBlocks = () => cloneBlocks(state.af.blocks).map((b) => ({ ...b, uid: generateUid() }));

  // 替换当前文稿（可撤销）：原文同时记为当前文稿的 source，之后可再换版式重排
  dom.afCopyBtn?.addEventListener('click', () => {
    if (state.af.blocks.length === 0) return;
    const doReplace = () => {
      pushUndo();
      state.blocks = freshBlocks();
      state.currentDocSource = dom.afInput.value;
      state.lastTemplate = '';
      state.lastSkin = null;
      state.selectedUid = state.blocks[0]?.uid || null;
      setMode(state.af.mode, { dirty: false });
      renderInspector();
      markCanvasDirty();
      closeImportDrawer();
      showToast('已用新排版替换当前文稿，可撤销', 'success');
    };
    if (state.blocks.length > 0) {
      showConfirm({
        title: '替换当前文稿',
        message: '会用这次排版覆盖当前文稿的全部内容（包括你手动改过的地方），可以用「撤销」恢复。继续吗？',
        confirmText: '替换',
        onConfirm: doReplace
      });
    } else {
      doReplace();
    }
  });

  // 追加到当前文稿末尾
  dom.afArchiveBtn?.addEventListener('click', () => {
    if (state.af.blocks.length === 0) return;
    pushUndo();
    const added = freshBlocks();
    state.blocks = [...state.blocks, ...added];
    state.selectedUid = added[0]?.uid || state.selectedUid;
    renderCanvas();
    renderInspector();
    markCanvasDirty();
    closeImportDrawer();
    showToast(`已追加 ${added.length} 块到当前文稿末尾，可撤销`, 'success');
  });

  // 生成为新文稿（先保存当前文稿）
  dom.afSendWorkbenchBtn?.addEventListener('click', async () => {
    if (state.af.blocks.length === 0) return;
    dom.afSendWorkbenchBtn.disabled = true;
    try {
      const ok = await importAsNewDocument({
        blocks: freshBlocks(),
        mode: state.af.mode,
        themeId: state.af.styleId,
        source: dom.afInput.value
      });
      if (ok) closeImportDrawer();
    } finally {
      dom.afSendWorkbenchBtn.disabled = state.af.blocks.length === 0;
    }
  });

  dom.importDrawerClose?.addEventListener('click', closeImportDrawer);
}

// ============================================================================
// 导入抽屉（M2 · C1）
// ============================================================================
function setAfMode(nextMode) {
  state.af.mode = nextMode;
  dom.afModeWechat.classList.toggle('is-active', nextMode === 'wechat');
  dom.afModeWechat.setAttribute('aria-selected', nextMode === 'wechat' ? 'true' : 'false');
  dom.afModeXhs.classList.toggle('is-active', nextMode === 'xhs');
  dom.afModeXhs.setAttribute('aria-selected', nextMode === 'xhs' ? 'true' : 'false');
}

export function isImportDrawerOpen() {
  return Boolean(dom.importDrawer && !dom.importDrawer.hidden);
}

export function openImportDrawer() {
  if (!dom.importDrawer) return;
  setAfMode(state.mode);
  // 当前文稿是导入来的：带出原文，方便换个版式重排
  if (!dom.afInput.value.trim() && state.currentDocSource) {
    dom.afInput.value = state.currentDocSource;
    runAutoFormat({ silent: true });
  }
  if (dom.importDrawerSub) {
    dom.importDrawerSub.textContent = state.currentDocId
      ? `当前文稿：${state.currentDocTitle || '未命名文章'}${state.currentDocSource ? ' · 已带出导入时的原文，可换版式重排' : ''}`
      : '粘贴文章，选好版式，生成为新文稿或追加到当前文稿';
  }
  dom.importDrawer.hidden = false;
  renderAutoFormatPreview();
  requestAnimationFrame(() => dom.afInput.focus());
}

export function closeImportDrawer() {
  if (!dom.importDrawer || dom.importDrawer.hidden) return;
  dom.importDrawer.hidden = true;
  dom.workbenchImportBtn?.focus();
}
