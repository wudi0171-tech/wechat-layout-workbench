// InkPress · 排版工作台 — 前端模块 assets.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { escapeHtml } from '../shared/engine.mjs';
import { $, apiFetch, dom, formatBytes, showConfirm, showToast, state } from './core.js';
import { insertAssetIntoCanvas, renderCanvas, renderInspector } from './canvas.js';
import { refreshAssets, refreshFolders } from './persistence.js';

// ============================================================================
// 7. 渲染右栏：Eagle 式素材库
// ============================================================================

export function renderCollectionList() {
  dom.collectionList.innerHTML = '';
  const total = state.collections.reduce((n, c) => n + c.count, 0);
  const rows = [{ name: '', label: '全部素材', count: total }, ...state.collections.map((c) => ({ name: c.name, label: c.name, count: c.count }))];
  for (const row of rows) {
    const isActive = state.assetFilters.collection === row.name;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `collection-row${isActive ? ' is-active' : ''}`;
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    const name = document.createElement('span');
    name.className = 'collection-name';
    name.textContent = row.label;
    const count = document.createElement('span');
    count.className = 'collection-count tabular-nums';
    count.textContent = row.count;
    btn.append(name, count);
    btn.addEventListener('click', () => {
      state.assetFilters.collection = row.name;
      refreshAssets().then(() => renderCollectionList());
    });
    dom.collectionList.appendChild(btn);
  }
}

export function updateFilterHint() {
  const f = state.assetFilters;
  const active = Boolean(f.collection || f.q || f.type);
  dom.assetFilterHint.hidden = !active;
  if (!active) return;
  const parts = [];
  if (f.collection) parts.push(f.collection);
  if (f.type) parts.push(f.type === 'gif' ? '动图' : '静态');
  if (f.q) parts.push('「' + f.q + '」');
  dom.assetFilterHintText.textContent = `${parts.join(' · ')} · ${state.galleryAssets.length} 项`;
}

export function fillCollectionSelects() {
  const names = state.collections.map((c) => c.name);
  if (!names.includes('我的上传')) names.push('我的上传');
  const sel = dom.assetEditCollection;
  const cur = sel.value;
  sel.innerHTML = '';
  for (const n of names) {
    const o = document.createElement('option');
    o.value = n;
    o.textContent = n;
    sel.appendChild(o);
  }
  if (names.includes(cur)) sel.value = cur;
}

export function renderAssetGrid() {
  const assets = state.galleryAssets || [];
  dom.assetCountLabel.textContent = `${assets.length} 项`;
  updateFilterHint();
  dom.assetGrid.innerHTML = '';

  if (assets.length === 0) {
    dom.assetGrid.innerHTML =
      '<div class="state-box">当前筛选条件下暂无素材。可点击右上角「上传素材」或直接拖拽图片到此区域。</div>';
    return;
  }

  for (const asset of assets) {
    const card = document.createElement('article');
    card.className = 'asset-card';
    card.setAttribute('role', 'gridcell');

    const thumbBox = document.createElement('div');
    thumbBox.className = 'asset-thumb-box';
    thumbBox.draggable = true;

    if (asset.type === 'gif') {
      const badge = document.createElement('span');
      badge.className = 'asset-type-mark';
      badge.textContent = 'GIF';
      thumbBox.appendChild(badge);

      const hasDistinctThumb = asset.thumb && asset.thumb !== asset.url;
      if (hasDistinctThumb) {
        const staticImg = document.createElement('img');
        staticImg.src = asset.thumb;
        staticImg.alt = asset.name;
        staticImg.loading = 'lazy';
        thumbBox.appendChild(staticImg);

        const liveImg = document.createElement('img');
        liveImg.className = 'asset-live-gif';
        liveImg.alt = asset.name;
        card.addEventListener(
          'mouseenter',
          () => {
            if (!liveImg.src) liveImg.src = asset.url;
          },
          { once: true }
        );
        thumbBox.appendChild(liveImg);
      } else {
        // 同一 URL 时用 Canvas 冻结首帧，悬停展示原动图
        const freezeCanvas = document.createElement('canvas');
        freezeCanvas.className = 'asset-freeze-canvas';
        const liveImg = document.createElement('img');
        liveImg.className = 'asset-live-gif';
        liveImg.src = asset.url;
        liveImg.alt = asset.name;
        liveImg.loading = 'lazy';
        liveImg.addEventListener('load', () => {
          const w = liveImg.naturalWidth || 200;
          const h = liveImg.naturalHeight || 200;
          freezeCanvas.width = w;
          freezeCanvas.height = h;
          const ctx = freezeCanvas.getContext('2d');
          if (ctx) ctx.drawImage(liveImg, 0, 0, w, h);
        });
        thumbBox.appendChild(freezeCanvas);
        thumbBox.appendChild(liveImg);
      }
    } else {
      const img = document.createElement('img');
      img.src = asset.thumb || asset.url;
      img.alt = asset.name;
      img.loading = 'lazy';
      thumbBox.appendChild(img);
    }

    // 悬停快捷操作按钮
    const hoverBar = document.createElement('div');
    hoverBar.className = 'asset-hover-bar';

    const insertBtn = document.createElement('button');
    insertBtn.type = 'button';
    insertBtn.className = 'asset-mini-btn';
    insertBtn.textContent = '插入';
    insertBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      insertAssetIntoCanvas(asset);
    });

    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'asset-mini-btn';
    detailBtn.textContent = '详情';
    detailBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openAssetModal(asset.id);
    });

    hoverBar.appendChild(insertBtn);
    hoverBar.appendChild(detailBtn);
    thumbBox.appendChild(hoverBar);

    // 拖拽到画布
    thumbBox.addEventListener('dragstart', (e) => {
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('application/x-studio-asset', asset.id);
    });

    // 双击打开大图详情
    thumbBox.addEventListener('dblclick', () => openAssetModal(asset.id));

    const foot = document.createElement('div');
    foot.className = 'asset-card-foot';
    foot.innerHTML = `
      <p class="asset-name" title="${escapeHtml(asset.name)}">${escapeHtml(asset.name)}</p>
    `;

    card.appendChild(thumbBox);
    card.appendChild(foot);
    dom.assetGrid.appendChild(card);
  }
}

// ============================================================================
// 8. 素材详情弹窗与上传流程
// ============================================================================

export function openAssetModal(assetId) {
  const asset = state.allAssetsById.get(assetId);
  if (!asset) return;
  state.activeAssetModalId = assetId;

  dom.assetModalTitle.textContent = asset.name;
  dom.assetModalImg.src = asset.url;
  dom.assetModalImg.alt = asset.name;
  dom.assetModalImg.hidden = false;
  dom.assetModalStage.classList.add('is-checkerboard');

  const metaParts = [
    asset.type === 'gif' ? 'GIF 动图' : '静态图片',
    asset.width && asset.height ? `${asset.width}×${asset.height}px` : '',
    asset.bytes ? formatBytes(asset.bytes) : ''
  ].filter(Boolean);
  dom.assetModalMeta.textContent = metaParts.join(' · ');

  dom.assetEditName.value = asset.name || '';
  fillCollectionSelects();
  const colName = asset.collection || '其他';
  if (![...dom.assetEditCollection.options].some((o) => o.value === colName)) {
    const o = document.createElement('option');
    o.value = colName;
    o.textContent = colName;
    dom.assetEditCollection.appendChild(o);
  }
  dom.assetEditCollection.value = colName;
  dom.assetEditTags.value = Array.isArray(asset.tags) ? asset.tags.join(', ') : '';

  dom.assetModal.hidden = false;
}

export function closeAssetModal() {
  dom.assetModal.hidden = true;
  state.activeAssetModalId = null;
}

export async function handleSaveAssetMeta(e) {
  e.preventDefault();
  const assetId = state.activeAssetModalId;
  if (!assetId) return;

  const payload = {
    name: dom.assetEditName.value.trim(),
    collection: dom.assetEditCollection.value,
    tags: dom.assetEditTags.value
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean)
  };

  try {
    const data = await apiFetch(`/api/assets/${encodeURIComponent(assetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data?.asset) {
      state.allAssetsById.set(data.asset.id, data.asset);
      showToast('素材信息已更新', 'success');
      closeAssetModal();
      await Promise.all([refreshFolders(), refreshAssets()]);
      renderCanvas();
      renderInspector();
    }
  } catch (err) {
    showToast(`更新失败：${err.message}`, 'error');
  }
}

export function handleDeleteAssetClick() {
  const assetId = state.activeAssetModalId;
  const asset = state.allAssetsById.get(assetId);
  if (!asset) return;

  showConfirm({
    title: '删除素材',
    message: `确定永久删除「${asset.name}」吗？此操作无法撤销。`,
    confirmText: '确认删除',
    onConfirm: async () => {
      try {
        await apiFetch(`/api/assets/${encodeURIComponent(assetId)}`, {
          method: 'DELETE'
        });
        state.allAssetsById.delete(assetId);
        closeAssetModal();
        showToast('素材已删除', 'success');
        await Promise.all([refreshFolders(), refreshAssets()]);
      } catch (err) {
        showToast(`删除失败：${err.message}`, 'error');
      }
    }
  });
}

export function openUploadModal(files) {
  const validFiles = Array.from(files || []).filter((f) =>
    f.type.startsWith('image/') || /\.gif$/i.test(f.name)
  );
  if (validFiles.length === 0) {
    showToast('请选择图片或 GIF 文件', 'error');
    return;
  }
  state.pendingUploadFiles = validFiles;
  dom.uploadFileSummary.textContent = `已选择 ${validFiles.length} 个文件：${validFiles
    .slice(0, 3)
    .map((f) => f.name)
    .join('、')}${validFiles.length > 3 ? ' 等' : ''}`;
  dom.uploadModal.hidden = false;
  dom.uploadConfirmBtn.focus();
}

export function closeUploadModal() {
  dom.uploadModal.hidden = true;
  state.pendingUploadFiles = [];
  dom.assetUploadInput.value = '';
}

export async function handleUploadSubmit(e) {
  e.preventDefault();
  if (state.pendingUploadFiles.length === 0) return;

  dom.uploadConfirmBtn.disabled = true;
  dom.uploadConfirmBtn.textContent = '上传中…';

  let successCount = 0;
  try {
    for (const file of state.pendingUploadFiles) {
      const formData = new FormData();
      formData.append('file', file);

      const data = await apiFetch('/api/assets', {
        method: 'POST',
        body: formData
      });
      if (data?.asset) {
        state.allAssetsById.set(data.asset.id, data.asset);
        successCount += 1;
      }
    }
    closeUploadModal();
    showToast(`成功上传 ${successCount} 项素材`, 'success');
    await Promise.all([refreshFolders(), refreshAssets()]);
  } catch (err) {
    showToast(`上传中断：${err.message}`, 'error');
  } finally {
    dom.uploadConfirmBtn.disabled = false;
    dom.uploadConfirmBtn.textContent = '开始上传';
  }
}
