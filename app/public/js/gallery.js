// 模板画廊：14 套整篇模板；六色槽色点条 + 气质筛选 + 防误覆盖的预览与套用。
import { TEMPLATE_SLOTS } from '../shared/themes.mjs';
import { renderComponentHtml } from '../shared/engine.mjs';
import { dom, state, showToast } from './core.js';
import { createThumbnail, disposeThumbnails } from './thumbnail.js';
import { createDocumentFromTemplate } from './documents.js';
import { applyTemplate } from './persistence.js';

export const TEMPLATE_GROUPS = {
  life: { label: '生活', ids: ['sage-life', 'warm-life', 'muji', 'travel'] },
  narrative: { label: '人文叙事', ids: ['liubai', 'night-read', 'geo', 'city', 'guochao'] },
  news: { label: '资讯', ids: ['tech', 'finance', 'newsletter'] },
  brand: { label: '品牌结尾', ids: ['brand-outro', 'brand-outro-compact'] }
};

const TEMPLATE_PINYIN = {
  liubai: 'lb',
  'sage-life': 'qssh',
  'night-read': 'ydxs',
  geo: 'dlrw',
  city: 'csjs',
  tech: 'kjqy',
  finance: 'cjgc',
  travel: 'lxbj',
  'warm-life': 'ndrw',
  guochao: 'xzs',
  newsletter: 'xxjx',
  muji: 'rxf',
  'brand-outro': 'jwppc',
  'brand-outro-compact': 'jwppcj'
};

let galleryState = { source: 'home', filter: 'all', selectedId: '' };

function groupOf(templateId) {
  for (const [key, group] of Object.entries(TEMPLATE_GROUPS)) {
    if (group.ids.includes(templateId)) return key;
  }
  return '';
}

function visibleTemplates() {
  const all = state.templates || [];
  if (galleryState.filter === 'all') return all;
  return all.filter((t) => groupOf(t.id) === galleryState.filter);
}

function slotColors(templateId) {
  const slots = TEMPLATE_SLOTS[templateId];
  if (!slots) return [];
  return [slots.primary, slots.secondary, slots.bgSoft, slots.textMain, slots.textMuted, slots.border].filter(Boolean);
}

function renderFilters() {
  const wrap = dom.tplGalleryFilters;
  if (!wrap) return;
  const tabs = [{ key: 'all', label: '全部' }, ...Object.entries(TEMPLATE_GROUPS).map(([key, g]) => ({ key, label: g.label }))];
  wrap.innerHTML = '';
  for (const tab of tabs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tpl-filter-btn${galleryState.filter === tab.key ? ' is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', galleryState.filter === tab.key ? 'true' : 'false');
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      galleryState.filter = tab.key;
      renderFilters();
      renderGalleryGrid();
    });
    wrap.appendChild(btn);
  }
}

function renderGalleryGrid() {
  const grid = dom.tplGalleryGrid;
  if (!grid) return;
  disposeThumbnails(grid);
  grid.innerHTML = '';
  const templates = visibleTemplates();
  if (!templates.length) {
    grid.innerHTML = '<div class="state-box">没有匹配该气质的模板。</div>';
    return;
  }
  const fromEditor = galleryState.source === 'editor';

  for (const tpl of templates) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'tpl-card';
    card.dataset.templateId = tpl.id;
    card.title = fromEditor ? '预览模板长图' : '用此模板新建文稿';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'tpl-thumb';
    thumbWrap.appendChild(createThumbnail({
      blocks: (tpl.blocks || []).slice(0, 8),
      mode: tpl.mode || 'wechat',
      cacheKey: `tpl:${tpl.id}`
    }));

    const name = document.createElement('p');
    name.className = 'tpl-card-name';
    name.textContent = tpl.name;

    const dots = document.createElement('div');
    dots.className = 'tpl-dots';
    for (const color of slotColors(tpl.id)) {
      const dot = document.createElement('span');
      dot.className = 'tpl-dot';
      dot.style.backgroundColor = color;
      dots.appendChild(dot);
    }

    const style = document.createElement('p');
    style.className = 'tpl-card-style';
    style.textContent = tpl.style || '';

    card.append(thumbWrap, name, dots, style);

    if (!fromEditor) {
      const use = document.createElement('span');
      use.className = 'tpl-card-use';
      use.textContent = '使用此模板';
      card.appendChild(use);
      card.addEventListener('click', () => useTemplateFromHome(tpl));
    } else {
      card.addEventListener('click', () => openTemplatePreview(tpl));
    }
    grid.appendChild(card);
  }
}

async function useTemplateFromHome(tpl) {
  const ok = await createDocumentFromTemplate(tpl);
  if (ok) closeTemplateGallery();
}

function openTemplatePreview(tpl) {
  galleryState.selectedId = tpl.id;
  if (dom.tplGalleryGrid) dom.tplGalleryGrid.hidden = true;
  if (dom.tplGalleryPreview) dom.tplGalleryPreview.hidden = false;
  if (dom.tplPreviewName) dom.tplPreviewName.textContent = `${tpl.name} · ${tpl.style || ''}`;
  const scroll = dom.tplPreviewBlocks;
  if (!scroll) return;
  scroll.innerHTML = '';
  const sheet = document.createElement('div');
  sheet.className = 'tpl-preview-sheet';
  const mode = tpl.mode === 'xhs' ? 'xhs' : 'wechat';
  (tpl.blocks || []).forEach((block, index) => {
    const comp = state.componentsById.get(block.componentId);
    if (!comp) return;
    const wrap = document.createElement('div');
    wrap.className = 'tpl-preview-block';
    const inner = document.createElement('div');
    inner.className = 'block-render-inner';
    inner.innerHTML = renderComponentHtml(comp, block.params || {}, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      forExport: false,
      mode,
      uid: block.uid || `tpl${index}`
    });
    wrap.appendChild(inner);
    sheet.appendChild(wrap);
  });
  scroll.appendChild(sheet);
  scroll.querySelectorAll('svg').forEach((svg) => {
    try { svg.pauseAnimations(); } catch { /* ignore */ }
  });
  if (dom.tplGalleryApply) dom.tplGalleryApply.dataset.templateId = tpl.id;
  dom.tplGalleryApply?.focus();
}

function backToGallery() {
  galleryState.selectedId = '';
  if (dom.tplGalleryGrid) dom.tplGalleryGrid.hidden = false;
  if (dom.tplGalleryPreview) dom.tplGalleryPreview.hidden = true;
  if (dom.tplPreviewBlocks) dom.tplPreviewBlocks.innerHTML = '';
}

export function openTemplateGallery({ source = 'home' } = {}) {
  if (!dom.templateGallery) return;
  if (!state.templates?.length) {
    showToast('模板数据还没加载完成', 'error');
    return;
  }
  galleryState = { source: source === 'editor' ? 'editor' : 'home', filter: 'all', selectedId: '' };
  backToGallery();
  renderFilters();
  renderGalleryGrid();
  const title = dom.templateGallery.querySelector('#template-gallery-title');
  if (title) title.textContent = galleryState.source === 'home' ? '从模板开始' : '模板画廊 · 预览后套用';
  dom.templateGallery.hidden = false;
  dom.tplGalleryGrid?.querySelector('button')?.focus();
}

export function closeTemplateGallery() {
  if (!dom.templateGallery) return;
  dom.templateGallery.hidden = true;
  if (dom.tplGalleryGrid) {
    disposeThumbnails(dom.tplGalleryGrid);
    dom.tplGalleryGrid.innerHTML = '';
  }
  backToGallery();
}

export function isTemplateGalleryOpen() {
  return Boolean(dom.templateGallery && !dom.templateGallery.hidden);
}

export function bindTemplateGallery() {
  if (!dom.templateGallery) return;
  dom.templateGalleryClose?.addEventListener('click', closeTemplateGallery);
  dom.templateGallery.addEventListener('click', (e) => {
    if (e.target === dom.templateGallery) closeTemplateGallery();
  });
  dom.tplPreviewBack?.addEventListener('click', backToGallery);
  dom.tplGalleryApply?.addEventListener('click', () => {
    const id = dom.tplGalleryApply.dataset.templateId || galleryState.selectedId;
    const tpl = (state.templates || []).find((t) => t.id === id);
    if (!tpl) return;
    closeTemplateGallery();
    applyTemplate(tpl.id);
  });
}

export function templateInitials(templateId) {
  return TEMPLATE_PINYIN[templateId] || '';
}