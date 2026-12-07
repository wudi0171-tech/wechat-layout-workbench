// 快捷键面板与全局键盘：面板开关、保存、撤销/复制、Esc 关闭与画布方向键。
import { closeConfirm, dom, redo, state, undo } from '../core.js';
import { copyFullArticle } from '../clipboard.js';
import { renderCanvasSelectionOnly, renderInspector } from '../canvas.js';
import { renderSaveStatus, saveStateToServer } from '../persistence.js';
import { closeImportDrawer, isImportDrawerOpen } from '../autoformat-view.js';
import { closeInlineEditor, isInlineEditorOpen } from '../inline-edit.js';
import { closeArchiveTitleModal } from '../archive.js';
import { closeAssetModal, closeUploadModal } from '../assets.js';
import { closeTemplateGallery, isTemplateGalleryOpen } from '../gallery.js';
import { closePalette, isPaletteOpen, togglePalette } from '../command-palette.js';
import { closeDocMenu } from './layout.js';

export function bindKeyboardEvents() {
  // ---- 快捷键面板 ----
  const setShortcutsPanelOpen = (open) => {
    dom.shortcutsPanel.hidden = !open;
  };
  dom.shortcutsCloseBtn.addEventListener('click', () => setShortcutsPanelOpen(false));
  document.addEventListener('click', (e) => {
    if (
      !dom.shortcutsPanel.hidden &&
      !dom.shortcutsPanel.contains(e.target) &&
      !dom.homeToolShortcuts?.contains(e.target)
    ) {
      setShortcutsPanelOpen(false);
    }
  });
  dom.homeToolShortcuts?.addEventListener('click', (e) => {
    e.stopPropagation();
    setShortcutsPanelOpen(dom.shortcutsPanel.hidden);
  });
  window.addEventListener('studio:open-shortcuts', () => setShortcutsPanelOpen(true));

  // ---- 全局键盘 ----
  document.addEventListener('keydown', (e) => {
    const isMod = e.metaKey || e.ctrlKey;
    const keyLower = e.key.toLowerCase();

    // 命令面板开关优先（面板内输入框的原生编辑快捷键由面板自身放行）
    if (isMod && keyLower === 'k') {
      e.preventDefault();
      togglePalette();
      return;
    }

    if (e.key === 'Escape') {
      if (isPaletteOpen()) { closePalette(); return; }
      if (isTemplateGalleryOpen()) { closeTemplateGallery(); return; }
      if (dom.docMenu && !dom.docMenu.hidden) { closeDocMenu(); return; }
      if (dom.previewModal && !dom.previewModal.hidden) { dom.previewModal.hidden = true; return; }
      if (!dom.confirmModal.hidden) return closeConfirm();
      if (!dom.archiveTitleModal.hidden) return closeArchiveTitleModal();
      if (!dom.uploadModal.hidden) return closeUploadModal();
      if (!dom.assetModal.hidden) return closeAssetModal();
      if (!dom.shortcutsPanel.hidden) return setShortcutsPanelOpen(false);
      if (isInlineEditorOpen()) return closeInlineEditor({ commit: false });
      if (isImportDrawerOpen()) return closeImportDrawer();
    }

    if (isPaletteOpen()) return; // 面板打开时：不拦截输入框原生快捷键

    const modalOpen =
      !dom.confirmModal.hidden ||
      !dom.archiveTitleModal.hidden ||
      !dom.uploadModal.hidden ||
      !dom.assetModal.hidden ||
      !document.getElementById('home-monitor-modal')?.hidden ||
      !document.getElementById('home-history-modal')?.hidden ||
      isImportDrawerOpen() ||
      isTemplateGalleryOpen();

    const activeEl = document.activeElement;
    const activeTag = activeEl?.tagName;
    const isEditingText =
      activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeEl?.isContentEditable;

    if (isMod && keyLower === 's') {
      e.preventDefault();
      saveStateToServer({ silent: false });
      return;
    }

    if (modalOpen) return;

    if (e.key === '?' && !isMod && !e.altKey && !isEditingText) {
      e.preventDefault();
      setShortcutsPanelOpen(dom.shortcutsPanel.hidden);
      return;
    }

    // Ctrl+Z 撤销 / Ctrl+Shift+Z 重做（编辑器）
    if (isMod && keyLower === 'z' && !isEditingText && state.activeView === 'editor') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }

    if (isMod && keyLower === 'c' && !isEditingText) {
      const selectedText = window.getSelection()?.toString()?.trim();
      if (e.shiftKey || !selectedText) {
        e.preventDefault();
        copyFullArticle();
      }
      return;
    }

    const moveCanvasFocus = (delta) => {
      if (state.blocks.length === 0) return;
      const currentIdx = state.blocks.findIndex((b) => b.uid === state.selectedUid);
      const nextIdx =
        delta > 0
          ? currentIdx < 0
            ? 0
            : Math.min(state.blocks.length - 1, currentIdx + 1)
          : currentIdx < 0
          ? state.blocks.length - 1
          : Math.max(0, currentIdx - 1);
      const nextBlock = state.blocks[nextIdx];
      if (!nextBlock) return;
      state.selectedUid = nextBlock.uid;
      renderCanvasSelectionOnly();
      renderInspector();
      const targetEl = dom.canvasBlocks.querySelector(`[data-uid="${nextBlock.uid}"]`);
      if (targetEl) {
        targetEl.focus({ preventScroll: true });
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };

    if (
      state.activeView === 'editor' &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      !isMod &&
      !e.altKey &&
      !isEditingText &&
      activeTag !== 'SELECT'
    ) {
      const inLeftOrRight = activeEl?.closest('#left-panel') || activeEl?.closest('#right-panel');
      if (!inLeftOrRight) {
        e.preventDefault();
        moveCanvasFocus(e.key === 'ArrowDown' ? 1 : -1);
      }
    }
  });

  // 保存状态相对时间：每分钟刷新一次
  setInterval(() => {
    if (state.activeView === 'editor') renderSaveStatus();
  }, 60000);
}
