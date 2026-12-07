// InkPress · 排版工作台 — 文稿与存档（UI v2 扩展：筛选 / 排序 / 双视图 / 回收站）
import { renderArticleHtml } from '../shared/engine.mjs';
import { $, apiFetch, buildEmbeddedDataUriMap, cloneBlocks, dom, formatRelativeTime, showConfirm, showToast, state } from './core.js';
import { writeRichHtmlToClipboard } from './clipboard.js';
import { computeBlocksWordCount, extractArticleTitle } from './canvas.js';
import { getTemplateDisplayName, switchView } from './views.js';
import { onDocumentDeleted, onDocumentRenamed, onDocumentRestored, onDocumentSavedAs, openDocument } from './documents.js';
import { confirmPermanentDelete, createDocCard, createDocRow, notifyDocsChanged } from './doc-card.js';
import { disposeThumbnails } from './thumbnail.js';

function docSummaryToList(doc) {
  return {
    ...doc,
    templateId: doc.templateId || doc.themeId || '',
    previewBlocks: Array.isArray(doc.previewBlocks)
      ? doc.previewBlocks
      : (Array.isArray(doc.blocks) ? doc.blocks.slice(0, 6) : [])
  };
}

// ============================================================================
// 存档命名 / 重命名弹窗
// ============================================================================

export function openArchiveTitleModal({ heading, defaultValue = '', submitText = '确认保存', onSubmit }) {
  dom.archiveTitleModalHeading.textContent = heading;
  dom.archiveTitleInput.value = defaultValue;
  const submitBtn = $('archive-title-submit-btn');
  if (submitBtn) submitBtn.textContent = submitText;
  state.archiveTitleSubmitCallback = onSubmit;
  dom.archiveTitleModal.hidden = false;
  dom.archiveTitleInput.focus();
  dom.archiveTitleInput.select();
}

export function closeArchiveTitleModal() {
  dom.archiveTitleModal.hidden = true;
  state.archiveTitleSubmitCallback = null;
}

export function promptSaveArchive({ blocks, mode = 'wechat', templateId = 'workbench', saveAs = false }) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    showToast('当前内容为空，请先添加或生成组件后再存档', 'error');
    return;
  }
  const suggestedTitle = extractArticleTitle(blocks, '新建排版文稿');
  const wordCount = computeBlocksWordCount(blocks, mode);

  openArchiveTitleModal({
    heading: saveAs ? '另存为新文稿' : '存入文章存档',
    defaultValue: suggestedTitle,
    submitText: saveAs ? '另存为' : '存入存档',
    onSubmit: async (title) => {
      try {
        const data = await apiFetch('/api/docs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            mode,
            themeId: templateId === 'workbench' ? '' : templateId,
            layout: state.layout,
            source: state.currentDocSource || '',
            blocks: cloneBlocks(blocks),
            wordCount
          })
        });
        if (data?.doc) {
          const item = docSummaryToList(data.doc);
          state.archives = [item, ...state.archives.filter((a) => a.id !== item.id)];
          if (saveAs) onDocumentSavedAs(item);
        } else {
          await refreshArchives({ silent: true });
        }
        notifyDocsChanged('save-as');
        renderArchiveGrid();
        showToast(saveAs ? `已另存为「${title}」，接下来编辑的是这一篇` : `已存入存档「${title}」`, 'success');
      } catch (err) {
        showToast(`存档失败：${err.message}`, 'error');
      }
    }
  });
}

export async function refreshArchives({ silent = false } = {}) {
  try {
    const data = await apiFetch('/api/docs?preview=6');
    if (Array.isArray(data?.docs)) {
      state.archives = data.docs.map(docSummaryToList);
      state.homeFetchedAt = 0;
      if (state.activeView === 'docs') renderArchiveGrid();
    }
  } catch (err) {
    if (!silent) {
      showToast(`读取文稿失败：${err.message}`, 'error');
    }
  }
}

export function openArchiveInWorkbench(archiveId) {
  return openDocument(archiveId);
}

export async function copyArchiveArticle(archive) {
  if (!archive?.blocks?.length) {
    showToast('该存档暂无可复制内容', 'error');
    return;
  }
  try {
    const dataUriMap = await buildEmbeddedDataUriMap(archive.blocks);
    const html = renderArticleHtml(archive.blocks, state.componentsById, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      dataUriMap,
      forExport: true,
      mode: archive.mode || 'wechat'
    });
    const ok = await writeRichHtmlToClipboard(html);
    if (ok) {
      showToast(`已复制「${archive.title}」富文本`, 'success');
    } else {
      showToast('剪贴板权限受限，请打开存档后导出 HTML', 'error');
    }
  } catch (err) {
    showToast(`复制失败：${err.message}`, 'error');
  }
}

export function promptRenameArchive(archive) {
  openArchiveTitleModal({
    heading: '重命名文稿',
    defaultValue: archive.title || '',
    submitText: '保存名称',
    onSubmit: async (nextTitle) => {
      try {
        const data = await apiFetch(`/api/docs/${encodeURIComponent(archive.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: nextTitle })
        });
        const updated = data?.doc
          ? docSummaryToList(data.doc)
          : { ...archive, title: nextTitle, updatedAt: new Date().toISOString() };
        state.archives = state.archives.map((a) => (a.id === archive.id ? updated : a));
        onDocumentRenamed(archive.id, nextTitle);
        notifyDocsChanged('rename');
        renderArchiveGrid();
        showToast('文稿名称已更新', 'success');
      } catch (err) {
        showToast(`重命名失败：${err.message}`, 'error');
      }
    }
  });
}

export function promptDeleteArchive(archive) {
  showConfirm({
    title: '删除文稿',
    message: `确定删除「${archive.title}」吗？文稿会先移入回收站，可在文稿页底部恢复。`,
    confirmText: '移入回收站',
    onConfirm: async () => {
      const wasCurrent = archive.id === state.currentDocId;
      const previous = wasCurrent ? { source: state.currentDocSource || '', autoTitle: state.currentDocAutoTitle } : null;
      try {
        const deleted = await apiFetch(`/api/docs/${encodeURIComponent(archive.id)}`, { method: 'DELETE' });
        const trashFile = deleted?.trashFile || '';
        state.archives = state.archives.filter((a) => a.id !== archive.id);
        onDocumentDeleted(archive.id);
        notifyDocsChanged('delete');
        renderArchiveGrid();
        refreshTrash({ silent: true });
        if (!trashFile) {
          showToast(`已删除「${archive.title}」（已移入回收站）`, 'default');
          return;
        }
        showToast(`已删除「${archive.title}」（已移入回收站）`, 'default', {
          actionText: '撤销删除',
          onAction: async () => {
            try {
              const restored = await apiFetch(`/api/features/trash/${encodeURIComponent(trashFile)}/restore`, { method: 'POST' });
              await Promise.all([refreshArchives({ silent: true }), refreshTrash({ silent: true })]);
              const restoredItem = (state.archives || []).find((a) => a.id === archive.id);
              if (wasCurrent) {
                onDocumentRestored({
                  ...archive,
                  ...restoredItem,
                  id: archive.id,
                  title: restoredItem?.title || restored?.doc?.title || archive.title,
                  source: previous?.source || ''
                }, { autoTitle: previous?.autoTitle ?? false });
              }
              notifyDocsChanged('restore');
              renderArchiveGrid();
              showToast(`已恢复文稿「${restoredItem?.title || archive.title}」`, 'success');
            } catch (restoreErr) {
              showToast(`撤销失败：${restoreErr.message}`, 'error');
            }
          }
        });
      } catch (err) {
        showToast(`删除失败：${err.message}`, 'error');
      }
    }
  });
}

// ============================================================================
// 文稿页：筛选 / 排序 / 双视图
// ============================================================================

function filteredDocs() {
  const query = (state.archiveSearch || '').trim().toLowerCase();
  const mode = state.docsFilters.mode;
  const sort = state.docsFilters.sort;
  const list = (state.archives || []).filter((item) => {
    if (mode && item.mode !== mode) return false;
    if (!query) return true;
    const hay = `${item.title || ''} ${getTemplateDisplayName(item.templateId || item.themeId)} ${item.mode || ''}`.toLowerCase();
    return hay.includes(query);
  });
  const timestamp = (v) => {
    const t = Number(v);
    if (t) return t;
    const d = new Date(v || 0);
    return Number.isNaN(d.getTime()) ? 0 : d.getTime();
  };
  if (sort === 'title') {
    list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh-Hans-CN'));
  } else if (sort === 'created') {
    list.sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt));
  } else {
    list.sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt));
  }
  return list;
}

export function renderArchiveGrid() {
  if (!dom.archiveGrid) return;
  const all = state.archives || [];
  const list = filteredDocs();
  const isList = state.docsFilters.view === 'list';
  dom.archiveGrid.classList.toggle('is-list', isList);

  if (dom.archiveSummaryText) {
    if (all.length === 0) dom.archiveSummaryText.textContent = '所有文稿都会自动保存在这里';
    else if (list.length === all.length) dom.archiveSummaryText.textContent = `共 ${all.length} 篇文稿 · 自动保存；点开继续写`;
    else dom.archiveSummaryText.textContent = `筛选出 ${list.length} 篇（共 ${all.length} 篇）`;
  }

  disposeThumbnails(dom.archiveGrid);
  dom.archiveGrid.innerHTML = '';

  if (all.length === 0) {
    dom.archiveGrid.innerHTML = `
      <div class="docs-empty-card">
        <p class="docs-empty-eyebrow">NO DRAFTS YET</p>
        <h3 class="docs-empty-title">还没有文稿</h3>
        <p class="docs-empty-desc">粘贴一篇文章一键排版，或者新建空白文稿从组件开始拼；编辑时会自动保存到这里。</p>
        <div class="docs-empty-actions">
          <button type="button" class="primary-btn" id="empty-go-autoformat">导入文本</button>
          <button type="button" class="secondary-btn" id="empty-go-workbench">新建空白文稿</button>
        </div>
      </div>
    `;
    $('empty-go-autoformat')?.addEventListener('click', () => switchView('autoformat'));
    $('empty-go-workbench')?.addEventListener('click', async () => {
      const { newDocument } = await import('./documents.js');
      newDocument();
    });
    return;
  }

  if (list.length === 0) {
    dom.archiveGrid.innerHTML = '<div class="state-box">没有匹配的文稿，试试清除搜索或筛选条件。</div>';
    return;
  }

  for (const item of list) {
    const isCurrent = item.id === state.currentDocId;
    const doc = {
      ...item,
      themeId: item.themeId || item.templateId || '',
      previewBlocks: item.previewBlocks || (Array.isArray(item.blocks) ? item.blocks.slice(0, 6) : [])
    };
    const node = isList ? createDocRow(doc, { isCurrent }) : createDocCard(doc, { isCurrent });
    dom.archiveGrid.appendChild(node);
  }
}

// ============================================================================
// 回收站：GET /api/features/trash · POST :file/restore · DELETE :file
// ============================================================================

export async function refreshTrash({ silent = false } = {}) {
  try {
    const data = await apiFetch('/api/features/trash');
    state.trash.files = Array.isArray(data?.files) ? data.files : [];
  } catch (err) {
    if (!silent) showToast(`回收站读取失败：${err.message}`, 'error');
    state.trash.files = state.trash.files || [];
  }
  if (dom.docsTrashCount) dom.docsTrashCount.textContent = `(${state.trash.files.length})`;
  if (state.trash.open) renderTrashList();
}

function renderTrashList() {
  const list = dom.docsTrashList;
  if (!list) return;
  const files = state.trash.files || [];
  list.innerHTML = '';
  if (!files.length) {
    list.innerHTML = '<div class="trash-empty">回收站是空的。</div>';
    return;
  }
  for (const file of files) {
    const row = document.createElement('div');
    row.className = 'trash-row';

    const main = document.createElement('div');
    main.className = 'trash-row-main';
    const title = document.createElement('span');
    title.className = 'trash-row-title';
    title.textContent = file.title || '未命名文章';
    const meta = document.createElement('span');
    meta.className = 'trash-row-meta tabular-nums';
    meta.textContent = `${file.mode === 'xhs' ? '小红书' : '公众号'} · ${formatRelativeTime(file.deletedAt)}删除`;
    main.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'trash-row-actions';
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'ghost-btn compact-btn';
    restoreBtn.textContent = '恢复';
    restoreBtn.addEventListener('click', () => restoreTrashFile(file));
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'ghost-btn compact-btn danger-text';
    deleteBtn.textContent = '彻底删除';
    deleteBtn.addEventListener('click', () => deleteTrashFile(file));
    actions.append(restoreBtn, deleteBtn);

    row.append(main, actions);
    list.appendChild(row);
  }
}

async function restoreTrashFile(file) {
  try {
    await apiFetch(`/api/features/trash/${encodeURIComponent(file.file)}/restore`, { method: 'POST' });
    showToast(`已恢复「${file.title}」`, 'success');
    await Promise.all([refreshTrash({ silent: true }), refreshArchives({ silent: true })]);
    notifyDocsChanged('restore-trash');
    renderArchiveGrid();
  } catch (err) {
    showToast(`恢复失败：${err.message}`, 'error');
  }
}

function deleteTrashFile(file) {
  confirmPermanentDelete(file.title || '这篇文稿', async () => {
    try {
      await apiFetch(`/api/features/trash/${encodeURIComponent(file.file)}`, { method: 'DELETE' });
      showToast(`已彻底删除「${file.title}」`, 'success');
      await refreshTrash({ silent: true });
    } catch (err) {
      showToast(`删除失败：${err.message}`, 'error');
    }
  });
}

function setTrashOpen(open) {
  state.trash.open = open;
  if (dom.docsTrashPanel) dom.docsTrashPanel.hidden = !open;
  dom.docsTrashToggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) renderTrashList();
}

export function bindDocsUI() {
  if (!dom.archiveGrid) return;

  let searchTimer = null;
  dom.archiveSearchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.archiveSearch = e.target.value.trim();
      renderArchiveGrid();
    }, 160);
  });

  document.querySelectorAll('[data-docs-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-docs-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      state.docsFilters.mode = btn.dataset.docsMode || '';
      renderArchiveGrid();
    });
  });

  dom.docsSortSelect?.addEventListener('change', (e) => {
    state.docsFilters.sort = e.target.value || 'updated';
    renderArchiveGrid();
  });

  document.querySelectorAll('[data-docs-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-docs-view]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      state.docsFilters.view = btn.dataset.docsView === 'list' ? 'list' : 'grid';
      renderArchiveGrid();
    });
  });

  dom.archiveImportBtn?.addEventListener('click', () => switchView('autoformat'));
  dom.archiveNewSaveBtn?.addEventListener('click', async () => {
    const { newDocument } = await import('./documents.js');
    newDocument();
  });

  dom.docsTrashToggle?.addEventListener('click', () => {
    const open = !state.trash.open;
    setTrashOpen(open);
    if (open) refreshTrash({ silent: true });
  });
}