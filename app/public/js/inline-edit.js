// InkPress · 排版工作台 — 前端模块 inline-edit.js（M2 · C3 画布原位编辑，2026-11-25）
//
// 双击画布上的文字 → 在原位弹出一个和字号、宽度贴合的文本框，只改「原始参数」，失焦 / Enter 写回并重新渲染。
// 刻意不在渲染出来的 DOM 上开 contenteditable（Gemini 审核意见）：避免输入法合成丢光标、粘贴带入脏 HTML、
// 回车生成不可控的 <div>/<br>、以及把 ==高亮== 这类原始标记吃掉。导出永远走引擎，不读 DOM。
//
// 定位规则：从双击的元素往上找，第一个「去掉空白和 == 标记后文字与某个 text/textarea 参数完全相同」的元素即目标；
// 找不到完全相同的，退而取唯一一个包含该文字的参数。SVG 互动组件、图片、数字/颜色参数不参与。
import { mergeComponentParams } from '../shared/engine.mjs';
import { dom, showToast, state } from './core.js';
import { renderInspector, updateBlockParam } from './canvas.js';
import { findParamForElement } from './inline-match.js';

export { findParamForElement };

let editor = null; // { uid, key, input, original, multiline, targetEl, prevVisibility }

export function isInlineEditorOpen() {
  return Boolean(editor);
}

export function closeInlineEditor({ commit = true } = {}) {
  if (!editor) return;
  const { uid, key, input, original, targetEl, prevVisibility } = editor;
  editor = null;
  const value = input.value;
  input.remove();
  if (targetEl && targetEl.isConnected) {
    targetEl.style.visibility = prevVisibility;
  }
  if (commit && value !== original) {
    updateBlockParam(uid, key, value);
    renderInspector();
  }
}

function autosize(input) {
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight + 2}px`;
}

function parseRgba(color) {
  if (!color || color === 'transparent') return null;
  const m = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)$/i);
  if (!m) return null;
  const a = m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
  if (!Number.isFinite(a) || a <= 0) return null;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: Math.min(1, a) };
}

function resolveOpaqueBackground(el) {
  const layers = [];
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (cur.classList?.contains('block-render-inner')) break;
    const parsed = parseRgba(getComputedStyle(cur).backgroundColor);
    if (parsed) {
      layers.push(parsed);
      if (parsed.a >= 0.999) break;
    }
    cur = cur.parentElement;
  }
  let r = 255;
  let g = 255;
  let b = 255;
  for (let i = layers.length - 1; i >= 0; i--) {
    const fg = layers[i];
    r = Math.round(fg.r * fg.a + r * (1 - fg.a));
    g = Math.round(fg.g * fg.a + g * (1 - fg.a));
    b = Math.round(fg.b * fg.a + b * (1 - fg.a));
  }
  return `rgb(${r}, ${g}, ${b})`;
}

function openEditor({ uid, def, el, value }) {
  closeInlineEditor({ commit: true });
  const rect = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  // 画布在宽屏有缩放：按实际显示尺寸放大字号，保证浮层和画面一样大
  const ratio = el.offsetHeight > 0 ? rect.height / el.offsetHeight : 1;
  const px = (v) => `${parseFloat(v) * ratio}px`;

  const input = document.createElement('textarea');
  input.className = 'inline-editor';
  input.value = value;
  input.setAttribute('aria-label', `编辑「${def.label || def.key}」`);
  input.spellcheck = false;
  const chromeX = 15; // 左右内边距 6px*2 + 边框 1.5px*2，保持正文行宽一致
  const width = Math.max(rect.width + chromeX, 180);
  const prevVisibility = el.style.visibility;
  el.style.visibility = 'hidden';

  Object.assign(input.style, {
    left: `${Math.max(8, Math.min(rect.left - chromeX / 2, window.innerWidth - width - 8))}px`,
    top: `${Math.max(8, rect.top - 4)}px`,
    width: `${width}px`,
    minHeight: `${Math.max(rect.height + 8, 32)}px`,
    fontSize: px(cs.fontSize),
    lineHeight: cs.lineHeight === 'normal' ? '1.6' : px(cs.lineHeight),
    fontFamily: cs.fontFamily,
    fontWeight: cs.fontWeight,
    letterSpacing: cs.letterSpacing === 'normal' ? 'normal' : px(cs.letterSpacing),
    textAlign: cs.textAlign,
    color: cs.color,
    backgroundColor: resolveOpaqueBackground(el)
  });
  document.body.appendChild(input);
  editor = { uid, key: def.key, input, original: value, multiline: def.type === 'textarea', targetEl: el, prevVisibility };
  autosize(input);
  input.focus();
  input.select();

  input.addEventListener('input', () => autosize(input));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeInlineEditor({ commit: false });
      return;
    }
    // 单行参数：Enter 提交；多行参数：Ctrl/⌘+Enter 提交，Enter 换行
    const isMod = e.ctrlKey || e.metaKey;
    if (e.key === 'Enter' && !e.isComposing && (isMod || !editor?.multiline)) {
      e.preventDefault();
      closeInlineEditor({ commit: true });
    }
  });
  input.addEventListener('blur', () => closeInlineEditor({ commit: true }));
}

export function bindInlineEdit() {
  if (!dom.canvasBlocks) return;
  dom.canvasBlocks.title = '双击文字可直接修改；单击选中后在右侧参数面板编辑全部参数';
  dom.canvasBlocks.addEventListener('dblclick', (e) => {
    const blockEl = e.target.closest('.canvas-block');
    if (!blockEl || e.target.closest('.block-floating-bar')) return;
    const block = state.blocks.find((b) => b.uid === blockEl.dataset.uid);
    const comp = block && state.componentsById.get(block.componentId);
    if (!comp) return;
    const params = mergeComponentParams(comp, block.params || {});
    // 画布内容为了选中/拖拽设了 pointer-events:none，双击事件只会落到块容器上；
    // 命中测试时临时恢复该块的指针事件，取回真实文字元素后再还原（只发生在双击瞬间）。
    let target = e.target;
    if (target === blockEl || target.classList?.contains('block-render-inner')) {
      const inner = blockEl.querySelector('.block-render-inner');
      if (inner) {
        const prev = inner.style.pointerEvents;
        inner.style.pointerEvents = 'auto';
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        inner.style.pointerEvents = prev;
        if (hit && hit !== inner && blockEl.contains(hit)) target = hit;
      }
    }
    const hit = findParamForElement(target, blockEl, comp, params);
    if (!hit) {
      showToast('这里不是可直接修改的文字，请在右侧参数面板编辑');
      return;
    }
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    openEditor({ uid: block.uid, def: hit.def, el: hit.el, value: params[hit.def.key] });
  });
  // 画布滚动 / 窗口缩放时浮层会错位：直接提交并关闭
  const commitOnMove = () => closeInlineEditor({ commit: true });
  document.getElementById('preview-scroll')?.addEventListener('scroll', commitOnMove, { passive: true });
  window.addEventListener('resize', commitOnMove);
}
