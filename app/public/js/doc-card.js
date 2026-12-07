// 文稿卡片（首页最近文稿 / 文稿页网格）与行（列表视图）共用组件。
// 悬停只在缩略图右上角浮出操作胶囊，卡片与标题不位移。
import { apiFetch, cloneBlocks, formatRelativeTime, showConfirm, showToast, state } from './core.js';
import { createThumbnail } from './thumbnail.js';
import { copyArchiveArticle, promptDeleteArchive, promptRenameArchive } from './archive.js';
import { openDocument } from './documents.js';
import { getTemplateDisplayName } from './views.js';

export const DOCS_CHANGED_EVENT = 'studio:docs-changed';

export function notifyDocsChanged(reason = 'update') {
  state.homeFetchedAt = 0;
  window.dispatchEvent(new CustomEvent(DOCS_CHANGED_EVENT, { detail: { reason } }));
}

export function docModeLabel(mode) {
  return mode === 'xhs' ? '小红书' : '公众号';
}

export function docUpdatedText(doc) {
  return `${docModeLabel(doc.mode)} · ${formatRelativeTime(doc.updatedAt || doc.createdAt)}`;
}

/** 通用锚点菜单：position: fixed，自动贴边，点击外部关闭 */
export function openAnchoredMenu(anchor, items) {
  const menu = document.createElement('div');
  menu.className = 'doc-menu';
  menu.setAttribute('role', 'menu');
  for (const item of items) {
    if (item.separator) {
      const sep = document.createElement('div');
      sep.className = 'doc-menu-sep';
      menu.appendChild(sep);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.textContent = item.label;
    if (item.danger) btn.classList.add('danger-text');
    if (item.disabled) btn.disabled = true;
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      close();
      await item.run?.();
    });
    menu.appendChild(btn);
  }
  document.body.appendChild(menu);

  const rect = anchor.getBoundingClientRect();
  const width = menu.offsetWidth || 184;
  const height = menu.offsetHeight || 160;
  const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
  const top = rect.bottom + height + 8 > window.innerHeight ? Math.max(8, rect.top - height - 6) : rect.bottom + 6;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  const onDocClick = (event) => {
    if (!menu.contains(event.target) && !anchor.contains(event.target)) close();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') { event.stopPropagation(); close(); }
  };
  const close = () => {
    menu.remove();
    document.removeEventListener('pointerdown', onDocClick, true);
    document.removeEventListener('keydown', onKey, true);
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', onDocClick, true);
    document.addEventListener('keydown', onKey, true);
  }, 0);
  return menu;
}

export async function copyDocumentById(id, title = '文稿') {
  try {
    const data = await apiFetch(`/api/docs/${encodeURIComponent(id)}`);
    const doc = data?.doc;
    if (!doc) throw new Error('文稿不存在');
    await copyArchiveArticle({ ...doc, templateId: doc.themeId });
  } catch (err) {
    showToast(`复制「${title}」失败：${err.message}`, 'error');
  }
}

export async function duplicateDocumentById(id) {
  try {
    const data = await apiFetch(`/api/docs/${encodeURIComponent(id)}`);
    const doc = data?.doc;
    if (!doc) throw new Error('文稿不存在');
    const res = await fetch('/api/docs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        blocks: cloneBlocks(doc.blocks || []),
        mode: doc.mode,
        themeId: doc.themeId || '',
        layout: doc.layout || state.layout,
        source: doc.source || '',
        title: `${doc.title || '未命名文章'} · 副本`,
        wordCount: doc.wordCount || 0
      })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body?.doc) throw new Error(body?.error || `HTTP ${res.status}`);
    notifyDocsChanged('duplicate');
    showToast(`已另存为「${body.doc.title}」`, 'success');
  } catch (err) {
    showToast(`另存失败：${err.message}`, 'error');
  }
}

function openMoreMenu(anchor, doc) {
  openAnchoredMenu(anchor, [
    { label: '重命名', run: () => promptRenameArchive(doc) },
    { label: '另存为副本', run: () => duplicateDocumentById(doc.id) },
    { label: '删除（移入回收站）', danger: true, run: () => promptDeleteArchive(doc) }
  ]);
}

function thumbKey(doc) {
  return `doc:${doc.id}:${doc.updatedAt || 0}`;
}

function buildPill(doc) {
  const pill = document.createElement('div');
  pill.className = 'doc-card-pill';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'doc-pill-btn';
  copyBtn.title = '复制全文';
  copyBtn.textContent = '复制';
  copyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    copyDocumentById(doc.id, doc.title);
  });

  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'doc-pill-btn is-more';
  moreBtn.title = '更多操作';
  moreBtn.setAttribute('aria-label', '更多操作');
  moreBtn.textContent = '···';
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openMoreMenu(moreBtn, doc);
  });

  pill.append(copyBtn, moreBtn);
  return pill;
}

/** 网格卡片：首页与文稿页共用 */
export function createDocCard(doc, { isCurrent = false } = {}) {
  const card = document.createElement('article');
  card.className = `doc-card${isCurrent ? ' is-current' : ''}`;
  card.dataset.docId = doc.id;
  card.setAttribute('role', 'listitem');

  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'doc-card-main';
  main.title = `打开「${doc.title || '未命名文章'}」`;
  main.addEventListener('click', () => openDocument(doc.id));
  main.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openDocument(doc.id);
    }
  });

  const thumb = document.createElement('div');
  thumb.className = 'doc-thumb';
  thumb.appendChild(createThumbnail({
    blocks: doc.previewBlocks || doc.blocks || [],
    mode: doc.mode,
    cacheKey: thumbKey(doc)
  }));

  const title = document.createElement('h3');
  title.className = 'doc-card-title';
  title.textContent = doc.title || '未命名文章';

  const meta = document.createElement('p');
  meta.className = 'doc-card-meta';
  meta.textContent = docUpdatedText(doc);

  main.append(thumb, title, meta);

  if (isCurrent) {
    const tag = document.createElement('span');
    tag.className = 'doc-card-tag';
    tag.textContent = '正在编辑';
    meta.textContent = '';
    meta.append(tag, document.createTextNode(` · ${docUpdatedText(doc)}`));
  }

  card.append(main, buildPill(doc));
  return card;
}

/** 首页 C3：样张式最近文稿（白边打印样张 + 悬停复制/更多） */
export function createDocSpecimen(doc, index = 2) {
  const article = document.createElement('article');
  article.className = 'home-specimen';
  article.dataset.docId = doc.id;
  article.setAttribute('role', 'listitem');

  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'specimen-main';
  main.title = `打开「${doc.title || '未命名文章'}」`;
  main.addEventListener('click', () => openDocument(doc.id));

  const print = document.createElement('div');
  print.className = 'specimen-print';
  print.appendChild(createThumbnail({
    blocks: doc.previewBlocks || (Array.isArray(doc.blocks) ? doc.blocks.slice(0, 6) : []),
    mode: doc.mode,
    cacheKey: thumbKey(doc)
  }));

  const row = document.createElement('div');
  row.className = 'specimen-row';
  const no = document.createElement('span');
  no.className = 'specimen-no';
  no.textContent = String(index).padStart(2, '0');
  const title = document.createElement('span');
  title.className = 'specimen-title';
  title.textContent = doc.title || '未命名文章';
  row.append(no, title);

  const meta = document.createElement('div');
  meta.className = 'specimen-meta';
  meta.textContent = docUpdatedText(doc);

  main.append(print, row, meta);
  article.append(main, buildPill(doc));
  return article;
}

/** 列表行：文稿页列表视图 */
export function createDocRow(doc, { isCurrent = false } = {}) {
  const row = document.createElement('div');
  row.className = `doc-row${isCurrent ? ' is-current' : ''}`;
  row.dataset.docId = doc.id;
  row.setAttribute('role', 'listitem');

  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'doc-row-title';
  title.textContent = doc.title || '未命名文章';
  title.addEventListener('click', () => openDocument(doc.id));
  if (isCurrent) {
    const tag = document.createElement('span');
    tag.className = 'doc-card-tag';
    tag.textContent = '正在编辑';
    title.appendChild(tag);
  }

  const mode = document.createElement('span');
  mode.className = 'doc-row-cell';
  mode.textContent = docModeLabel(doc.mode);

  const style = document.createElement('span');
  style.className = 'doc-row-cell';
  style.textContent = getTemplateDisplayName(doc.themeId || doc.templateId);

  const words = document.createElement('span');
  words.className = 'doc-row-cell tabular-nums';
  words.textContent = `${Number(doc.wordCount) || 0} 字`;

  const updated = document.createElement('span');
  updated.className = 'doc-row-cell tabular-nums';
  updated.textContent = formatRelativeTime(doc.updatedAt || doc.createdAt);

  const actions = document.createElement('div');
  actions.className = 'doc-row-actions';

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'ghost-btn';
  openBtn.textContent = isCurrent ? '继续编辑' : '打开';
  openBtn.addEventListener('click', () => openDocument(doc.id));

  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'ghost-btn';
  moreBtn.textContent = '···';
  moreBtn.title = '更多操作';
  moreBtn.addEventListener('click', () => openMoreMenu(moreBtn, doc));

  actions.append(openBtn, moreBtn);
  row.append(title, mode, style, words, updated, actions);
  return row;
}

/** 永删确认（回收站用） */
export function confirmPermanentDelete(name, onConfirm) {
  showConfirm({
    title: '彻底删除',
    message: `「${name}」将被永久删除，无法恢复。确定吗？`,
    confirmText: '永久删除',
    onConfirm
  });
}