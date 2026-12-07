// 应用壳事件：确认弹窗、一级导航、文稿命名弹窗与功能模块挂载。
import { closeConfirm, dom, state } from '../core.js';
import { switchView } from '../views.js';
import { bindAutoFormatEvents } from '../autoformat-view.js';
import { bindInlineEdit } from '../inline-edit.js';
import { bindDocsUI, closeArchiveTitleModal } from '../archive.js';
import { bindHomeUI } from '../home.js';
import { bindTemplateGallery } from '../gallery.js';
import { bindCommandPalette } from '../command-palette.js';
import { bindUiThemes } from '../ui-themes.js';

export function bindAppEvents() {
  // ---- 确认弹窗 ----
  dom.confirmModalClose.addEventListener('click', () => closeConfirm());
  dom.confirmCancelBtn.addEventListener('click', () => closeConfirm());
  dom.confirmModal.addEventListener('click', (e) => {
    if (e.target === dom.confirmModal) closeConfirm();
  });
  dom.confirmOkBtn.addEventListener('click', async () => {
    const cb = state.confirmCallback;
    closeConfirm({ cancelled: false });
    if (typeof cb === 'function') await cb();
  });

  // ---- 一级导航 ----
  dom.navTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchView(tab.dataset.view));
  });
  dom.brandName?.addEventListener('click', () => switchView('home'));
  dom.brandName?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      switchView('home');
    }
  });
  dom.homeAllDocs?.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('docs');
  });
  document.querySelectorAll('[data-go-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goView));
  });

  // ---- 文稿命名弹窗 ----
  dom.archiveTitleModalClose?.addEventListener('click', closeArchiveTitleModal);
  dom.archiveTitleCancelBtn?.addEventListener('click', closeArchiveTitleModal);
  dom.archiveTitleModal?.addEventListener('click', (e) => {
    if (e.target === dom.archiveTitleModal) closeArchiveTitleModal();
  });
  dom.archiveTitleModalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = dom.archiveTitleInput.value.trim();
    if (!title) return;
    const cb = state.archiveTitleSubmitCallback;
    closeArchiveTitleModal();
    if (typeof cb === 'function') await cb(title);
  });

  // ---- 功能模块 ----
  bindUiThemes();
  bindInlineEdit();
  bindAutoFormatEvents();
  bindDocsUI();
  bindHomeUI();
  bindTemplateGallery();
  bindCommandPalette();
}
