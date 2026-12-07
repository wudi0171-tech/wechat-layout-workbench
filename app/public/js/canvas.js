// InkPress · 排版工作台 — 前端模块 canvas.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { mergeComponentParams, renderComponentHtml } from '../shared/engine.mjs';
import { $, dom, generateUid, markCanvasDirty, pushUndo, showToast, state } from './core.js';
import { copySingleBlock, htmlToPlainText } from './clipboard.js';
import { buildParamControl } from './library.js';

// ============================================================================
// 6. 渲染中栏：排版画布 & 参数编辑器
// ============================================================================

export function addBlockToCanvas(componentId, initialParams = null, insertIndex = -1) {
  const comp = state.componentsById.get(componentId);
  if (!comp) return;
  pushUndo();

  const block = {
    uid: generateUid(),
    componentId,
    params: mergeComponentParams(comp, initialParams || {})
  };

  if (insertIndex >= 0 && insertIndex <= state.blocks.length) {
    state.blocks.splice(insertIndex, 0, block);
  } else {
    state.blocks.push(block);
  }

  state.selectedUid = block.uid;
  renderCanvas();
  renderInspector();
  markCanvasDirty();
  showToast(`已添加「${comp.name}」`);

  // 滚动画布到底部或选中块
  requestAnimationFrame(() => {
    const el = dom.canvasBlocks.querySelector(`[data-uid="${block.uid}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}

export function moveBlock(uid, delta) {
  const idx = state.blocks.findIndex((b) => b.uid === uid);
  if (idx < 0) return;
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= state.blocks.length) return;
  pushUndo();
  const [moved] = state.blocks.splice(idx, 1);
  state.blocks.splice(targetIdx, 0, moved);
  renderCanvas();
  markCanvasDirty();
}

export function reorderBlockTo(fromUid, toUid, placeAfter) {
  if (!fromUid || !toUid || fromUid === toUid) return;
  const fromIdx = state.blocks.findIndex((b) => b.uid === fromUid);
  if (fromIdx < 0) return;

  pushUndo();
  const [moved] = state.blocks.splice(fromIdx, 1);
  let toIdx = state.blocks.findIndex((b) => b.uid === toUid);
  if (toIdx < 0) {
    state.blocks.push(moved);
  } else {
    if (placeAfter) toIdx += 1;
    state.blocks.splice(toIdx, 0, moved);
  }
  renderCanvas();
  markCanvasDirty();
}

export function deleteBlock(uid) {
  const idx = state.blocks.findIndex((b) => b.uid === uid);
  if (idx < 0) return;
  pushUndo();
  state.blocks.splice(idx, 1);
  if (state.selectedUid === uid) {
    state.selectedUid = state.blocks[idx]?.uid || state.blocks[idx - 1]?.uid || null;
  }
  renderCanvas();
  renderInspector();
  markCanvasDirty();
  showToast('已删除组件块（可按 Ctrl+Z 撤销）');
}

export function updateBlockParam(uid, key, value, { coalesce = false } = {}) {
  const block = state.blocks.find((b) => b.uid === uid);
  if (!block) return;
  pushUndo(coalesce ? 650 : 0);
  block.params = { ...(block.params || {}), [key]: value };

  // 局部刷新该块预览，避免整列表重建导致输入框失焦
  const blockEl = dom.canvasBlocks.querySelector(`[data-uid="${uid}"]`);
  const comp = state.componentsById.get(block.componentId);
  if (blockEl && comp) {
    const inner = blockEl.querySelector('.block-render-inner');
    if (inner) {
      inner.innerHTML = renderComponentHtml(comp, block.params, {
        assetsById: state.allAssetsById,
        chapterIndex: state.chapterIndex,
        forExport: false,
        mode: state.mode
      });
    }
  }
  updateCanvasMeta();
  syncInspectorVariantActive(block, comp);
  markCanvasDirty();
}

function isVariantMatched(comp, merged, variant) {
  const entries = Object.entries(variant?.params || {});
  if (entries.length === 0) return false;
  const paramTypeByKey = new Map((comp?.params || []).map((p) => [p.key, p.type]));
  const styleEntries = entries.filter(([k]) => {
    const t = paramTypeByKey.get(k);
    return t !== 'text' && t !== 'textarea';
  });
  const checkEntries = styleEntries.length > 0 ? styleEntries : entries;
  return checkEntries.every(([k, expected]) => {
    const actual = merged[k];
    const t = paramTypeByKey.get(k);
    if (t === 'color') {
      return String(actual ?? '').trim().toLowerCase() === String(expected ?? '').trim().toLowerCase();
    }
    if (t === 'number') {
      return Number(actual) === Number(expected);
    }
    return String(actual ?? '').trim() === String(expected ?? '').trim();
  });
}

function syncInspectorVariantActive(block, comp) {
  if (!block || !comp || state.selectedUid !== block.uid || !Array.isArray(comp.variants)) return;
  const merged = mergeComponentParams(comp, block.params);
  dom.inspectorBody.querySelectorAll('.variant-btn[data-variant-id]').forEach((btn) => {
    const v = comp.variants.find((item) => item.id === btn.dataset.variantId);
    const active = v ? isVariantMatched(comp, merged, v) : false;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

export function insertAssetIntoCanvas(asset) {
  if (!asset) return;
  const selected = state.blocks.find((b) => b.uid === state.selectedUid);
  const selectedComp = selected ? state.componentsById.get(selected.componentId) : null;
  const hasImageParam = selectedComp?.params?.some((p) => p.type === 'image');

  if (selected && hasImageParam) {
    updateBlockParam(selected.uid, 'image', asset.id);
    renderInspector();
    showToast(`已替换选中块的素材为「${asset.name}」`, 'success');
    return;
  }

  // 若未选中含图块，自动按素材类型新建组件块
  const preferCompId =
    asset.type === 'gif' && state.componentsById.has('sticker-block')
      ? 'sticker-block'
      : state.componentsById.has('image-text-card')
      ? 'image-text-card'
      : state.components.find((c) => c.params?.some((p) => p.type === 'image'))?.id;

  if (!preferCompId) {
    showToast('当前组件库没有可容纳图片的组件', 'error');
    return;
  }

  addBlockToCanvas(preferCompId, { image: asset.id });
}

export function computeBlocksWordCount(blocks, mode = 'wechat') {
  let charCount = 0;
  for (const b of blocks || []) {
    const comp = state.componentsById.get(b.componentId);
    if (!comp) continue;
    const html = renderComponentHtml(comp, b.params, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      forExport: true,
      mode
    });
    charCount += htmlToPlainText(html).replace(/\s+/g, '').length;
  }
  return charCount;
}

export function extractArticleTitle(blocks, fallback = '未命名文章') {
  const titleBlock = (blocks || []).find((b) => b.componentId === 'title-card');
  if (titleBlock?.params?.title?.trim()) return titleBlock.params.title.trim();
  const headingBlock = (blocks || []).find((b) => b.componentId === 'section-heading' || b.componentId === 'chapter-gif');
  if (headingBlock?.params?.title?.trim()) return headingBlock.params.title.trim();
  const bodyBlock = (blocks || []).find((b) => b.componentId === 'body-paragraph');
  if (bodyBlock?.params?.content?.trim()) {
    return bodyBlock.params.content.trim().split(/\r?\n/)[0].slice(0, 28);
  }
  return fallback;
}

export function updateCanvasMeta() {
  const modeLabel = state.mode === 'xhs' ? '小红书 3:4 卡片' : '公众号模式 · 375px';
  dom.canvasModeLabel.textContent = modeLabel;
  dom.canvasBlockCount.textContent = `${state.blocks.length} 块`;

  const charCount = computeBlocksWordCount(state.blocks, state.mode);
  dom.canvasWordCount.textContent = `${charCount.toLocaleString('en-US')} 字`;

  // 更新预览头部标题
  const titleBlock = state.blocks.find((b) => b.componentId === 'title-card');
  dom.devicePreviewTitle.textContent =
    titleBlock?.params?.title?.trim() || '排版实时预览';
  dom.deviceModeHint.textContent =
    state.mode === 'xhs' ? '小红书 3:4 卡片' : '公众号长文预览';

  dom.deviceFrame.classList.toggle('is-wechat', state.mode === 'wechat');
  dom.deviceFrame.classList.toggle('is-xhs', state.mode === 'xhs');
}

export function renderCanvas() {
  updateCanvasMeta();
  dom.canvasBlocks.innerHTML = '';

  if (state.blocks.length === 0) {
    dom.canvasDropzone.innerHTML =
      '<span>画布暂无内容：从左侧拖入组件、套用上方整篇模板，或拖入右侧素材</span>';
    return;
  }

  dom.canvasDropzone.innerHTML =
    '<span>从左侧拖入组件、右侧拖入素材，至此快速追加</span>';

  let draggingUid = null;
  const builtCards = [];

  state.blocks.forEach((block, index) => {
    const comp = state.componentsById.get(block.componentId);
    const card = document.createElement('div');
    card.className = `canvas-block${state.selectedUid === block.uid ? ' is-selected' : ''}`;
    card.dataset.uid = block.uid;
    card.dataset.cardPage = `${index + 1} / ${state.blocks.length}`;
    card.setAttribute('role', 'listitem');
    card.setAttribute('tabindex', '0');
    card.draggable = true;

    // 悬浮操作条
    const bar = document.createElement('div');
    bar.className = 'block-floating-bar';

    const label = document.createElement('span');
    label.className = 'block-bar-label';
    label.textContent = comp?.name || block.componentId;
    bar.appendChild(label);

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'block-bar-btn';
    upBtn.textContent = '上移';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      moveBlock(block.uid, -1);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'block-bar-btn';
    downBtn.textContent = '下移';
    downBtn.disabled = index === state.blocks.length - 1;
    downBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      moveBlock(block.uid, 1);
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'block-bar-btn';
    copyBtn.textContent = '复制';
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      copySingleBlock(block.componentId, block.params);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'block-bar-btn is-danger';
    delBtn.textContent = '删除';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteBlock(block.uid);
    });

    bar.appendChild(upBtn);
    bar.appendChild(downBtn);
    bar.appendChild(copyBtn);
    bar.appendChild(delBtn);
    card.appendChild(bar);

    // 渲染结果容器
    const inner = document.createElement('div');
    inner.className = 'block-render-inner';
    inner.innerHTML = renderComponentHtml(comp, block.params, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      uid: block.uid,
      forExport: false,
      mode: state.mode
    });
    card.appendChild(inner);

    // 点击选中块
    card.addEventListener('click', () => {
      state.selectedUid = block.uid;
      if (!state.inspectorVisible) {
        state.inspectorVisible = true;
        dom.inspectorPane.classList.remove('is-hidden');
        dom.toggleInspectorBtn.setAttribute('aria-pressed', 'true');
        if (window.innerWidth > 980 && window.innerWidth <= 1640) {
          dom.workspace?.classList.add('is-right-collapsed');
          dom.toggleRightBtn?.setAttribute('aria-pressed', 'false');
        }
      }
      renderCanvasSelectionOnly();
      renderInspector();
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });

    // 原生拖拽排序 + 素材拖入替换
    card.addEventListener('dragstart', (e) => {
      draggingUid = block.uid;
      card.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-canvas-block', block.uid);
    });

    card.addEventListener('dragend', () => {
      draggingUid = null;
      card.classList.remove('is-dragging');
      dom.canvasBlocks.querySelectorAll('.canvas-block').forEach((el) => {
        el.classList.remove('is-drag-over-top', 'is-drag-over-bottom', 'is-asset-drop-target');
      });
    });

    card.addEventListener('dragover', (e) => {
      const types = Array.from(e.dataTransfer?.types || []);
      if (types.includes('application/x-studio-asset')) {
        const imgDef = comp?.params?.find((p) => p.type === 'image' && !p.optional);
        const curImg = imgDef ? mergeComponentParams(comp, block.params)[imgDef.key] : '';
        if (imgDef && !curImg) {
          e.preventDefault();
          e.stopPropagation();
          card.classList.add('is-asset-drop-target');
        }
        return;
      }
      if (types.includes('application/x-canvas-block') && draggingUid !== block.uid) {
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        card.classList.toggle('is-drag-over-bottom', isAfter);
        card.classList.toggle('is-drag-over-top', !isAfter);
      }
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('is-drag-over-top', 'is-drag-over-bottom', 'is-asset-drop-target');
    });

    card.addEventListener('drop', (e) => {
      card.classList.remove('is-drag-over-top', 'is-drag-over-bottom', 'is-asset-drop-target');
      const assetId = e.dataTransfer?.getData('application/x-studio-asset');
      if (assetId) {
        const imgDef = comp?.params?.find((p) => p.type === 'image' && !p.optional);
        const curImg = imgDef ? mergeComponentParams(comp, block.params)[imgDef.key] : '';
        if (imgDef && !curImg) {
          e.preventDefault();
          e.stopPropagation();
          state.selectedUid = block.uid;
          updateBlockParam(block.uid, imgDef.key, assetId);
          renderCanvasSelectionOnly();
          renderInspector();
          const asset = state.allAssetsById.get(assetId);
          showToast(`已填入「${comp.name}」图片${asset ? `：${asset.name}` : ''}`, 'success');
        }
        return; // 其余情况冒泡到画布容器，按最近位置插入
      }

      const sourceUid = e.dataTransfer?.getData('application/x-canvas-block');
      if (sourceUid && sourceUid !== block.uid) {
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        reorderBlockTo(sourceUid, block.uid, isAfter);
      }
    });

    builtCards.push(card);
  });

  if (state.mode !== 'xhs') {
    builtCards.forEach((c) => dom.canvasBlocks.appendChild(c));
    return;
  }

  // 小红书：先量内容高度，再按 3:4 卡片容量分页，避免小部件独占空卡
  const measurer = document.createElement('div');
  measurer.style.cssText = 'position:absolute;left:-99999px;top:0;width:313px;visibility:hidden;';
  document.body.appendChild(measurer);
  const heights = builtCards.map((c) => {
    const clone = c.querySelector('.block-render-inner').cloneNode(true);
    clone.querySelectorAll('img').forEach((im) => {
      if (!im.style.height) im.style.height = '240px';
    });
    measurer.appendChild(clone);
    return measurer.lastChild.offsetHeight + 14;
  });
  measurer.remove();
  const PAGE_BUDGET = 400;
  const pages = [];
  let cur = [];
  let curH = 0;
  builtCards.forEach((c, i) => {
    if (cur.length && curH + heights[i] > PAGE_BUDGET) {
      pages.push(cur);
      cur = [];
      curH = 0;
    }
    cur.push(c);
    curH += heights[i];
  });
  if (cur.length) pages.push(cur);
  pages.forEach((group, pi) => {
    const page = document.createElement('div');
    page.className = 'canvas-page';
    page.dataset.page = `${pi + 1} / ${pages.length}`;
    group.forEach((c) => page.appendChild(c));
    dom.canvasBlocks.appendChild(page);
  });
}

export function renderCanvasSelectionOnly() {
  dom.canvasBlocks.querySelectorAll('.canvas-block').forEach((el) => {
    el.classList.toggle('is-selected', el.dataset.uid === state.selectedUid);
  });
}

export function renderInspector() {
  const block = state.blocks.find((b) => b.uid === state.selectedUid);
  if (!block) {
    dom.inspectorTitle.textContent = '参数编辑';
    dom.inspectorBody.innerHTML =
      '<div class="state-box">在画布中点击任意组件块，即可在此编辑文案、颜色、序号或替换配图。</div>';
    return;
  }

  const comp = state.componentsById.get(block.componentId);
  if (!comp) {
    dom.inspectorTitle.textContent = '参数编辑';
    dom.inspectorBody.innerHTML = '<div class="state-box">未找到该组件定义。</div>';
    return;
  }

  dom.inspectorTitle.textContent = `编辑 · ${comp.name}`;
  dom.inspectorBody.innerHTML = '';

  const merged = mergeComponentParams(comp, block.params);

  // 若组件定义了预设变体 variants
  if (Array.isArray(comp.variants) && comp.variants.length > 0) {
    const varWrap = document.createElement('div');
    varWrap.className = 'variant-row';
    const vLabel = document.createElement('span');
    vLabel.className = 'variant-label';
    vLabel.textContent = '版式预设';
    varWrap.appendChild(vLabel);

    const vBtns = document.createElement('div');
    vBtns.className = 'variant-btns';
    for (const v of comp.variants) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = isVariantMatched(comp, merged, v);
      btn.className = `variant-btn${active ? ' is-active' : ''}`;
      btn.dataset.variantId = v.id || v.name;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = v.name;
      btn.addEventListener('click', () => {
        pushUndo();
        block.params = { ...block.params, ...(v.params || {}) };
        renderCanvas();
        renderInspector();
        markCanvasDirty();
      });
      vBtns.appendChild(btn);
    }
    varWrap.appendChild(vBtns);
    dom.inspectorBody.appendChild(varWrap);
  }

  const groupDefs = [
    { id: 'content', label: '文案内容', match: (t) => t === 'text' || t === 'textarea' || t === 'pairs' || t === 'timeline' },
    { id: 'color', label: '配色', match: (t) => t === 'color' },
    { id: 'style', label: '版式与样式', match: (t) => t === 'select' || t === 'number' },
    { id: 'media', label: '配图素材', match: (t) => t === 'image' }
  ];
  const buckets = groupDefs.map((g) => ({ ...g, items: [] }));
  const fallbackBucket = buckets[0];
  for (const def of comp.params || []) {
    const bucket = buckets.find((g) => g.match(def.type)) || fallbackBucket;
    bucket.items.push(def);
  }
  const nonEmptyBuckets = buckets.filter((g) => g.items.length > 0);
  const useGroups = nonEmptyBuckets.length >= 2;

  const appendControl = (container, def) => {
    const ctrl = buildParamControl(def, merged[def.key], (newVal) => {
      const coalesce = def.type === 'text' || def.type === 'textarea' || def.type === 'pairs' || def.type === 'timeline' || def.type === 'color';
      updateBlockParam(block.uid, def.key, newVal, { coalesce });
      if (def.type === 'image') {
        renderInspector();
      }
    });
    container.appendChild(ctrl);
  };

  if (!useGroups) {
    for (const def of comp.params || []) {
      appendControl(dom.inspectorBody, def);
    }
  } else {
    for (const group of nonEmptyBuckets) {
      const section = document.createElement('div');
      section.className = `inspector-section is-${group.id}`;

      const heading = document.createElement('div');
      heading.className = 'inspector-section-title';
      heading.textContent = group.label;
      section.appendChild(heading);

      if (group.id === 'color' && group.items.length >= 2) {
        const grid = document.createElement('div');
        grid.className = 'inspector-color-grid';
        for (const def of group.items) appendControl(grid, def);
        section.appendChild(grid);
      } else {
        for (const def of group.items) appendControl(section, def);
      }
      dom.inspectorBody.appendChild(section);
    }
  }

  const tip = document.createElement('div');
  tip.className = 'inspector-tip';
  tip.innerHTML = '<strong>工作台小提示</strong>拖拽右侧素材到画布可就近插入或填入空图槽；长文段落用 ==文字== 生成重点批注；密度、留白与换肤在顶栏全局生效，均可撤销。';
  dom.inspectorBody.appendChild(tip);
}
