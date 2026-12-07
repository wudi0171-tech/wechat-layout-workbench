// 编辑器布局事件：栏折叠、模式/模板/换肤、工具条、文稿菜单、检查器与画布拖拽。
import { dom, markCanvasDirty, pushUndo, redo, showConfirm, showToast, state, undo } from '../core.js';
import { copyFullArticle, exportHtmlFile } from '../clipboard.js';
import { addBlockToCanvas, renderCanvas, renderInspector } from '../canvas.js';
import { getLibComponentParams } from '../library.js';
import { applySkin, applyTemplate, bootstrap, saveStateToServer, setLayout, setMode } from '../persistence.js';
import { switchView } from '../views.js';
import { openImportDrawer } from '../autoformat-view.js';
import { duplicateCurrentDoc, newDocument, promptRenameCurrentDoc } from '../documents.js';
import { openTemplateGallery } from '../gallery.js';

export function closeDocMenu() {
  if (!dom.docMenu || dom.docMenu.hidden) return;
  dom.docMenu.hidden = true;
  dom.currentDocLabel?.setAttribute('aria-expanded', 'false');
}

export function bindLayoutEvents() {
  const mobileMq = window.matchMedia('(max-width: 980px)');
  const midDesktopMq = window.matchMedia('(min-width: 981px) and (max-width: 1640px)');

  const setInspectorState = (visible) => {
    state.inspectorVisible = visible;
    dom.inspectorPane.classList.toggle('is-hidden', !visible);
    dom.toggleInspectorBtn.setAttribute('aria-pressed', String(visible));
    // 中宽桌面（981–1640px，含 1440px）展开参数面板时自动收起右侧素材库，保持舒适三栏
    if (visible && midDesktopMq.matches && !dom.workspace.classList.contains('is-right-collapsed')) {
      dom.workspace.classList.add('is-right-collapsed');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
    }
  };

  // ---- 栏折叠 ----
  dom.toggleLeftBtn.addEventListener('click', () => {
    dom.workspace.classList.toggle('is-left-collapsed');
    dom.toggleLeftBtn.setAttribute('aria-pressed', String(!dom.workspace.classList.contains('is-left-collapsed')));
  });
  dom.toggleRightBtn.addEventListener('click', () => {
    const willCollapse = !dom.workspace.classList.contains('is-right-collapsed');
    dom.workspace.classList.toggle('is-right-collapsed', willCollapse);
    dom.toggleRightBtn.setAttribute('aria-pressed', String(!willCollapse));
    // 中宽桌面展开素材库时自动收起参数面板，避免四栏挤压
    if (!willCollapse && midDesktopMq.matches && state.inspectorVisible) {
      setInspectorState(false);
    }
  });
  dom.drawerScrim.addEventListener('click', () => {
    dom.workspace.classList.add('is-left-collapsed', 'is-right-collapsed');
    dom.toggleLeftBtn.setAttribute('aria-pressed', 'false');
    dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
    if (mobileMq.matches) {
      setInspectorState(false);
    }
  });
  let desktopInspectorVisible = true;
  const syncDrawerMode = (mq) => {
    if (mq.matches) {
      desktopInspectorVisible = state.inspectorVisible;
      dom.workspace.classList.add('is-left-collapsed', 'is-right-collapsed');
      dom.toggleLeftBtn.setAttribute('aria-pressed', 'false');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
      setInspectorState(false);
    } else {
      dom.workspace.classList.remove('is-left-collapsed');
      dom.toggleLeftBtn.setAttribute('aria-pressed', 'true');
      const collapseRight = midDesktopMq.matches && desktopInspectorVisible;
      dom.workspace.classList.toggle('is-right-collapsed', collapseRight);
      dom.toggleRightBtn.setAttribute('aria-pressed', String(!collapseRight));
      state.inspectorVisible = desktopInspectorVisible;
      dom.inspectorPane.classList.toggle('is-hidden', !state.inspectorVisible);
      dom.toggleInspectorBtn.setAttribute('aria-pressed', String(state.inspectorVisible));
    }
  };
  mobileMq.addEventListener('change', syncDrawerMode);
  midDesktopMq.addEventListener('change', (mq) => {
    if (mq.matches && state.inspectorVisible && !dom.workspace.classList.contains('is-right-collapsed')) {
      dom.workspace.classList.add('is-right-collapsed');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'false');
    } else if (!mq.matches && !mobileMq.matches && dom.workspace.classList.contains('is-right-collapsed')) {
      dom.workspace.classList.remove('is-right-collapsed');
      dom.toggleRightBtn.setAttribute('aria-pressed', 'true');
    }
  });

  // ---- 模式 / 模板 / 换肤 ----
  dom.modeWechatBtn.addEventListener('click', () => setMode('wechat'));
  dom.modeXhsBtn.addEventListener('click', () => setMode('xhs'));
  dom.templateSelect.addEventListener('change', (e) => {
    if (e.target.value) applyTemplate(e.target.value);
  });
  dom.templateGalleryBtn?.addEventListener('click', () => openTemplateGallery({ source: 'editor' }));
  dom.skinSelect.addEventListener('change', (e) => {
    if (e.target.value) applySkin(e.target.value);
    e.target.value = '';
  });
  dom.afDensitySelect.addEventListener('change', () => setLayout({ density: dom.afDensitySelect.value }));
  dom.afWhitespaceSelect.addEventListener('change', () => setLayout({ whitespace: dom.afWhitespaceSelect.value }));
  dom.afSkinSelect.addEventListener('change', (e) => {
    if (e.target.value) applySkin(e.target.value, 'af');
    e.target.value = '';
  });

  // ---- 编辑器工具条 ----
  dom.undoBtn.addEventListener('click', undo);
  dom.redoBtn?.addEventListener('click', redo);
  dom.saveStateBtn.addEventListener('click', () => saveStateToServer({ silent: false }));
  dom.exportHtmlBtn.addEventListener('click', exportHtmlFile);
  dom.copyAllBtn.addEventListener('click', copyFullArticle);
  dom.retryBootstrapBtn.addEventListener('click', bootstrap);
  dom.workbenchImportBtn?.addEventListener('click', () => openImportDrawer());
  dom.topbarImportBtn?.addEventListener('click', () => switchView('autoformat'));
  dom.topbarNewDocBtn?.addEventListener('click', () => newDocument());

  // ---- 文稿标题菜单 ----
  const openDocMenu = () => {
    if (!dom.docMenu) return;
    dom.docMenu.hidden = false;
    dom.currentDocLabel?.setAttribute('aria-expanded', 'true');
    const rect = dom.currentDocLabel.getBoundingClientRect();
    const width = dom.docMenu.offsetWidth || 184;
    const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.left));
    dom.docMenu.style.left = `${left}px`;
    dom.docMenu.style.top = `${rect.bottom + 6}px`;
  };
  dom.currentDocLabel?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (dom.docMenu?.hidden) openDocMenu();
    else closeDocMenu();
  });
  dom.docMenuRename?.addEventListener('click', () => { closeDocMenu(); promptRenameCurrentDoc(); });
  dom.docMenuNew?.addEventListener('click', () => { closeDocMenu(); newDocument(); });
  dom.docMenuDuplicate?.addEventListener('click', () => { closeDocMenu(); duplicateCurrentDoc(); });
  document.addEventListener('pointerdown', (e) => {
    if (!dom.docMenu || dom.docMenu.hidden) return;
    if (dom.docMenu.contains(e.target) || dom.currentDocLabel?.contains(e.target)) return;
    closeDocMenu();
  });
  window.addEventListener('resize', closeDocMenu);

  // ---- 中栏控制 ----
  const toggleInspector = () => {
    setInspectorState(!state.inspectorVisible);
  };
  dom.toggleInspectorBtn.addEventListener('click', toggleInspector);
  dom.densitySelect.addEventListener('change', () => setLayout({ density: dom.densitySelect.value }));
  dom.whitespaceSelect.addEventListener('change', () => setLayout({ whitespace: dom.whitespaceSelect.value }));
  dom.darkPreviewBtn.addEventListener('click', () => setLayout({ darkPreview: !state.layout.darkPreview }, { rerender: false }));
  dom.inspectorCloseBtn.addEventListener('click', toggleInspector);

  dom.clearCanvasBtn.addEventListener('click', () => {
    if (state.blocks.length === 0) return;
    showConfirm({
      title: '清空排版画布',
      message: `确定清空当前画布中的 ${state.blocks.length} 个组件块吗？清空后可通过撤销恢复。`,
      confirmText: '确认清空',
      onConfirm: () => {
        pushUndo();
        state.blocks = [];
        state.selectedUid = null;
        renderCanvas();
        renderInspector();
        markCanvasDirty();
        showToast('画布已清空');
      }
    });
  });

  // ---- 画布拖拽（素材 / 组件） ----
  dom.canvasDropzone.addEventListener('dragover', (e) => {
    const types = e.dataTransfer?.types || [];
    if (types.includes('application/x-studio-asset') || types.includes('application/x-studio-component')) {
      e.preventDefault();
      dom.canvasDropzone.classList.add('is-drag-active');
    }
  });
  dom.canvasDropzone.addEventListener('dragleave', () => {
    dom.canvasDropzone.classList.remove('is-drag-active');
  });
  dom.canvasDropzone.addEventListener('drop', (e) => {
    dom.canvasDropzone.classList.remove('is-drag-active');
    const compId = e.dataTransfer?.getData('application/x-studio-component');
    if (compId) {
      e.preventDefault();
      const comp = state.componentsById.get(compId);
      if (comp) addBlockToCanvas(compId, { ...getLibComponentParams(comp) });
      return;
    }
    const assetId = e.dataTransfer?.getData('application/x-studio-asset');
    if (assetId) {
      e.preventDefault();
      const asset = state.allAssetsById.get(assetId);
      if (asset) {
        const compId =
          asset.type === 'gif' && state.componentsById.has('sticker-block')
            ? 'sticker-block'
            : 'image-text-card';
        addBlockToCanvas(compId, { image: asset.id });
      }
    }
  });

  const clearInsertIndicators = () => {
    dom.canvasBlocks.querySelectorAll('.canvas-block').forEach((el) => el.classList.remove('is-drag-over-top', 'is-drag-over-bottom', 'is-asset-drop-target'));
  };
  const nearestInsert = (clientY) => {
    const cards = [...dom.canvasBlocks.querySelectorAll('.canvas-block')];
    if (!cards.length) return { index: 0, el: null, after: false };
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect();
      if (clientY < r.top + r.height / 2) return { index: i, el: cards[i], after: false };
    }
    return { index: cards.length, el: cards[cards.length - 1], after: true };
  };
  dom.canvasBlocks.addEventListener('dragover', (e) => {
    const types = e.dataTransfer?.types || [];
    if (!types.includes('application/x-studio-asset') && !types.includes('application/x-studio-component')) return;
    e.preventDefault();
    clearInsertIndicators();
    const { el, after } = nearestInsert(e.clientY);
    if (el) el.classList.add(after ? 'is-drag-over-bottom' : 'is-drag-over-top');
  });
  dom.canvasBlocks.addEventListener('dragleave', (e) => {
    if (!dom.canvasBlocks.contains(e.relatedTarget)) clearInsertIndicators();
  });
  dom.canvasBlocks.addEventListener('drop', (e) => {
    const dragCompId = e.dataTransfer?.getData('application/x-studio-component');
    if (dragCompId) {
      e.preventDefault();
      clearInsertIndicators();
      const comp = state.componentsById.get(dragCompId);
      if (!comp) return;
      const { index } = nearestInsert(e.clientY);
      addBlockToCanvas(dragCompId, { ...getLibComponentParams(comp) }, index);
      return;
    }
    const assetId = e.dataTransfer?.getData('application/x-studio-asset');
    if (!assetId) return;
    e.preventDefault();
    clearInsertIndicators();
    const asset = state.allAssetsById.get(assetId);
    if (!asset) return;
    const { index } = nearestInsert(e.clientY);
    const compId = asset.type === 'gif'
      ? (state.componentsById.has('motion-divider') ? 'motion-divider' : 'sticker-block')
      : (state.componentsById.has('image-plain') ? 'image-plain' : 'image-text-card');
    addBlockToCanvas(compId, { image: asset.id }, index);
  });


}
