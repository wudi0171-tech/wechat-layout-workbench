// InkPress · 排版工作台 — 前端模块 library.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { escapeHtml, mergeComponentParams, renderComponentHtml, sanitizeColor } from '../shared/engine.mjs';
import { $, dom, state } from './core.js';
import { copySingleBlock } from './clipboard.js';
import { addBlockToCanvas } from './canvas.js';
import { applySkinToParams } from './persistence.js';

// ============================================================================
// 5. 渲染左栏：组件库
// ============================================================================

export function renderCategoryTabs() {
  const tabs = [{ id: 'all', name: '全部' }, ...(state.categories || [])];
  dom.categoryTabs.innerHTML = '';

  for (const cat of tabs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `cat-btn${state.activeCategoryId === cat.id ? ' is-active' : ''}`;
    btn.setAttribute('aria-selected', state.activeCategoryId === cat.id ? 'true' : 'false');
    btn.textContent = cat.name;
    btn.addEventListener('click', () => {
      state.activeCategoryId = cat.id;
      renderCategoryTabs();
      renderComponentList();
    });
    dom.categoryTabs.appendChild(btn);
  }
}

export function renderLayerTabs() {
  const layers = [
    { id: 'all', name: '全部' },
    { id: 'skeleton', name: '骨架' },
    { id: 'content', name: '内容' },
    { id: 'brand', name: '品牌' }
  ];
  dom.layerTabs.innerHTML = '';
  for (const layer of layers) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `layer-btn${state.activeLayerId === layer.id ? ' is-active' : ''}`;
    btn.setAttribute('aria-selected', state.activeLayerId === layer.id ? 'true' : 'false');
    btn.textContent = layer.name;
    btn.addEventListener('click', () => {
      state.activeLayerId = layer.id;
      renderLayerTabs();
      renderComponentList();
    });
    dom.layerTabs.appendChild(btn);
  }
}

export function getLibComponentParams(comp) {
  if (!state.libCustomParams.has(comp.id)) {
    state.libCustomParams.set(comp.id, mergeComponentParams(comp, {}));
  }
  return state.libCustomParams.get(comp.id);
}

export function buildParamControl(def, currentValue, onChange, { compact = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'field-group';

  const label = document.createElement('label');
  label.textContent = def.label;
  wrap.appendChild(label);

  if (def.type === 'textarea' || def.type === 'pairs' || def.type === 'timeline') {
    const ta = document.createElement('textarea');
    ta.className = 'textarea-input';
    if (compact) ta.style.minHeight = '60px';
    ta.value = String(currentValue ?? '');
    ta.addEventListener('input', (e) => onChange(e.target.value));
    wrap.appendChild(ta);
  } else if (def.type === 'select') {
    const sel = document.createElement('select');
    sel.className = 'select-control';
    sel.style.width = '100%';
    sel.style.maxWidth = 'none';
    for (const opt of def.options || []) {
      const val = typeof opt === 'object' ? opt.value : opt;
      const text = typeof opt === 'object' ? opt.label : opt;
      const optionEl = document.createElement('option');
      optionEl.value = String(val);
      optionEl.textContent = String(text);
      if (String(currentValue) === String(val)) optionEl.selected = true;
      sel.appendChild(optionEl);
    }
    sel.addEventListener('change', (e) => onChange(e.target.value));
    wrap.appendChild(sel);
  } else if (def.type === 'color') {
    const row = document.createElement('div');
    row.className = 'color-field-row';
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'color-swatch-input';
    picker.value = sanitizeColor(currentValue, '#5e8e3e').slice(0, 7);
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.className = 'text-input tabular-nums';
    textInput.value = String(currentValue ?? '');

    picker.addEventListener('input', (e) => {
      textInput.value = e.target.value;
      onChange(e.target.value);
    });
    textInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (/^#[0-9a-fA-F]{6}$/.test(val)) picker.value = val;
      onChange(val);
    });
    row.appendChild(picker);
    row.appendChild(textInput);
    wrap.appendChild(row);
  } else if (def.type === 'number') {
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.className = 'text-input tabular-nums';
    numInput.value = String(currentValue ?? def.default ?? 0);
    numInput.addEventListener('input', (e) => onChange(Number(e.target.value)));
    wrap.appendChild(numInput);
  } else if (def.type === 'image') {
    const box = document.createElement('div');
    box.className = 'image-field-box';

    const assetObj = state.allAssetsById.get(String(currentValue || ''));
    const previewUrl = assetObj ? assetObj.url : String(currentValue || '');

    const previewRow = document.createElement('div');
    previewRow.className = 'image-field-preview';

    if (previewUrl) {
      const img = document.createElement('img');
      img.className = 'image-field-thumb';
      img.src = previewUrl;
      img.alt = assetObj?.name || '已选素材';
      previewRow.appendChild(img);

      const info = document.createElement('div');
      info.className = 'image-field-empty';
      info.textContent = assetObj ? assetObj.name : previewUrl;
      previewRow.appendChild(info);
    } else {
      const emptyInfo = document.createElement('div');
      emptyInfo.className = 'image-field-empty';
      emptyInfo.textContent = '未选择图片，可从右侧素材库拖入或点击素材插入';
      previewRow.appendChild(emptyInfo);
    }
    box.appendChild(previewRow);

    const actions = document.createElement('div');
    actions.className = 'image-field-actions';

    const urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.className = 'text-input';
    urlInput.placeholder = '素材 ID 或图片链接';
    urlInput.value = String(currentValue ?? '');
    urlInput.addEventListener('change', (e) => onChange(e.target.value.trim()));
    actions.appendChild(urlInput);

    if (currentValue) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'ghost-btn compact-btn';
      clearBtn.textContent = '清除';
      clearBtn.addEventListener('click', () => onChange(''));
      actions.appendChild(clearBtn);
    }
    box.appendChild(actions);

    // 支持直接从右侧素材库拖拽到图片参数框
    box.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types.includes('application/x-studio-asset')) {
        e.preventDefault();
        box.classList.add('is-drag-active');
      }
    });
    box.addEventListener('dragleave', () => box.classList.remove('is-drag-active'));
    box.addEventListener('drop', (e) => {
      box.classList.remove('is-drag-active');
      const assetId = e.dataTransfer?.getData('application/x-studio-asset');
      if (assetId) {
        e.preventDefault();
        onChange(assetId);
      }
    });

    wrap.appendChild(box);
  } else {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.value = String(currentValue ?? '');
    input.addEventListener('input', (e) => onChange(e.target.value));
    wrap.appendChild(input);
  }

  return wrap;
}

export function renderComponentList() {
  const list = state.components.filter(
    (c) => (state.activeCategoryId === 'all' || c.categoryId === state.activeCategoryId)
      && (state.activeLayerId === 'all' || c.layer === state.activeLayerId)
  );

  dom.componentCount.textContent = `${list.length} 套`;
  dom.componentList.innerHTML = '';

  if (state.components.length === 0) {
    dom.componentList.innerHTML = '<div class="state-box">服务端暂未返回可用组件。</div>';
    return;
  }

  if (list.length === 0) {
    dom.componentList.innerHTML = '<div class="state-box">当前分类暂无组件。</div>';
    return;
  }

  for (const comp of list) {
    const params = getLibComponentParams(comp);
    const card = document.createElement('article');
    card.className = 'comp-card';
    card.draggable = true;
    card.title = '拖入画布按最近位置插入，或点击「加入画布」';
    card.addEventListener('mousedown', (e) => {
      card._dragFromInteractive = !!e.target.closest('button, input, textarea, select');
    });
    card.addEventListener('dragstart', (e) => {
      if (card._dragFromInteractive) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('application/x-studio-component', comp.id);
      card.classList.add('is-dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('is-dragging'));

    // 标题与描述
    const head = document.createElement('div');
    head.className = 'comp-card-head';
    head.innerHTML = `
      <div class="comp-card-info">
        <h3 class="comp-card-name">${escapeHtml(comp.name)}<span class="comp-card-layer">${escapeHtml({ skeleton: '骨架', content: '内容', brand: '品牌' }[comp.layer] || '内容')}</span></h3>
        <p class="comp-card-desc" title="${escapeHtml(comp.description || '')}">${escapeHtml(comp.description || '')}</p>
      </div>
    `;
    card.appendChild(head);

    // 实时小预览
    const previewBox = document.createElement('div');
    previewBox.className = 'comp-preview-box';
    const scaleInner = document.createElement('div');
    scaleInner.className = 'comp-preview-scale';
    scaleInner.innerHTML = renderComponentHtml(comp, applySkinToParams(comp, params), {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      forExport: false,
      mode: 'wechat'
    });
    previewBox.appendChild(scaleInner);
    card.appendChild(previewBox);

    // 操作栏
    const actions = document.createElement('div');
    actions.className = 'comp-card-actions';

    const leftBtns = document.createElement('div');
    leftBtns.className = 'comp-card-actions-left';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'secondary-btn compact-btn';
    addBtn.textContent = '加入画布';
    addBtn.addEventListener('click', () => {
      addBlockToCanvas(comp.id, { ...getLibComponentParams(comp) });
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'ghost-btn compact-btn';
    copyBtn.textContent = '复制';
    copyBtn.addEventListener('click', () => {
      copySingleBlock(comp.id, { ...getLibComponentParams(comp) });
    });

    leftBtns.appendChild(addBtn);
    leftBtns.appendChild(copyBtn);

    const tuneBtn = document.createElement('button');
    tuneBtn.type = 'button';
    tuneBtn.className = 'ghost-btn compact-btn';
    const isExpanded = state.expandedLibEditor.has(comp.id);
    tuneBtn.textContent = isExpanded ? '收起参数' : '调参';
    tuneBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

    const paramDrawer = document.createElement('div');
    paramDrawer.className = 'comp-quick-params';
    paramDrawer.hidden = !isExpanded;

    tuneBtn.addEventListener('click', () => {
      if (state.expandedLibEditor.has(comp.id)) {
        state.expandedLibEditor.delete(comp.id);
        paramDrawer.hidden = true;
        tuneBtn.textContent = '调参';
        tuneBtn.setAttribute('aria-expanded', 'false');
      } else {
        state.expandedLibEditor.add(comp.id);
        paramDrawer.hidden = false;
        tuneBtn.textContent = '收起参数';
        tuneBtn.setAttribute('aria-expanded', 'true');
      }
    });

    // 渲染可调参数表单
    for (const def of comp.params || []) {
      const ctrl = buildParamControl(
        def,
        params[def.key],
        (newVal) => {
          params[def.key] = newVal;
          scaleInner.innerHTML = renderComponentHtml(comp, applySkinToParams(comp, params), {
            assetsById: state.allAssetsById,
            chapterIndex: state.chapterIndex,
            forExport: false,
            mode: 'wechat'
          });
        },
        { compact: true }
      );
      paramDrawer.appendChild(ctrl);
    }

    actions.appendChild(leftBtns);
    actions.appendChild(tuneBtn);
    card.appendChild(actions);
    card.appendChild(paramDrawer);
    dom.componentList.appendChild(card);
  }
}
