// 真实渲染缩略图：Shadow DOM 隔离 + ResizeObserver 动态缩放 + 底部羽化渐隐。
// 同屏多篇含相同 SVG 组件的文稿时，clipPath / linearGradient / SMIL 的 id 互不干扰。
import { renderComponentHtml } from '../shared/engine.mjs';
import { state } from './core.js';

const CACHE_LIMIT = 80;
const htmlCache = new Map();
const animatedHosts = new Set();
let observer = null;

const SHADOW_CSS = `
:host {
  all: initial;
  display: block;
  width: 375px;
  background: var(--c-paper, #fcfbf8);
  color: #1c1b18;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
}
.thumb-article {
  width: 375px;
  box-sizing: border-box;
  padding: 16px;
  background: var(--c-paper, #fcfbf8);
}
.thumb-article img {
  max-width: 100%;
}
`;

function getObserver() {
  if (observer) return observer;
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const host = entry.target;
      observer.unobserve(host);
      const run = host.__thumbRender;
      if (typeof run === 'function') run();
    }
  }, { rootMargin: '240px 0px', threshold: 0.01 });
  return observer;
}

function buildHtml(blocks, mode) {
  const pieces = [];
  (blocks || []).forEach((block, index) => {
    const comp = state.componentsById.get(block.componentId);
    if (!comp) return;
    try {
      pieces.push(renderComponentHtml(comp, block.params || {}, {
        assetsById: state.allAssetsById,
        chapterIndex: state.chapterIndex,
        forExport: false,
        mode: mode === 'xhs' ? 'xhs' : 'wechat',
        uid: block.uid || `thumb${index}`
      }));
    } catch (err) {
      console.warn('[thumbnail] 组件渲染失败：', block.componentId, err);
    }
  });
  return pieces.join('');
}

function cachedHtml(cacheKey, blocks, mode) {
  const key = cacheKey || `anon:${mode}:${(blocks || []).length}`;
  if (cacheKey && htmlCache.has(key)) return htmlCache.get(key);
  const html = buildHtml(blocks, mode);
  if (cacheKey) {
    htmlCache.set(key, html);
    if (htmlCache.size > CACHE_LIMIT) {
      const oldest = htmlCache.keys().next().value;
      htmlCache.delete(oldest);
    }
  }
  return html;
}

function renderInto(host, { blocks, mode, cacheKey }) {
  const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const html = cachedHtml(cacheKey, blocks, mode);
  shadow.innerHTML = `<style>${SHADOW_CSS}</style><div class="thumb-article">${html}</div>`;
  animatedHosts.add(host);
  shadow.querySelectorAll('svg').forEach((svg) => {
    try { svg.pauseAnimations(); } catch { /* 非 SVG 动画宿主 */ }
  });
  shadow.querySelectorAll('img').forEach((img) => {
    img.loading = 'lazy';
    img.decoding = 'async';
  });
}

function watchScale(frame) {
  if (typeof ResizeObserver === 'undefined') {
    frame.style.setProperty('--thumb-scale', '0.5');
    return;
  }
  const ro = new ResizeObserver((entries) => {
    const width = entries[0]?.contentRect?.width || 0;
    if (width > 0) frame.style.setProperty('--thumb-scale', String(width / 375));
  });
  ro.observe(frame);
  frame.__thumbResize = ro;
}

/**
 * 创建缩略图容器。
 * @param {{blocks: Array, mode?: string, cacheKey?: string, eager?: boolean}} options
 * @returns {HTMLElement} 可直接插入文档的 .thumb-frame
 */
export function createThumbnail({ blocks = [], mode = 'wechat', cacheKey = '', eager = false } = {}) {
  const frame = document.createElement('div');
  frame.className = 'thumb-frame';

  const skeleton = document.createElement('div');
  skeleton.className = 'thumb-skeleton';

  const scale = document.createElement('div');
  scale.className = 'thumb-scale';
  scale.setAttribute('inert', '');
  scale.setAttribute('aria-hidden', 'true');

  const host = document.createElement('div');
  host.className = 'thumb-host';
  host.setAttribute('inert', '');
  host.setAttribute('aria-hidden', 'true');
  scale.appendChild(host);

  const fade = document.createElement('div');
  fade.className = 'thumb-fade';

  frame.append(skeleton, scale, fade);
  watchScale(frame);

  const render = () => {
    if (frame.dataset.rendered === '1') return;
    renderInto(host, { blocks, mode, cacheKey });
    frame.dataset.rendered = '1';
    skeleton.remove();
  };
  host.__thumbRender = render;

  frame.__thumbDispose = () => {
    if (frame.__thumbDisposed) return;
    frame.__thumbDisposed = true;
    frame.__thumbResize?.disconnect();
    frame.__thumbResize = null;
    observer?.unobserve(host);
    animatedHosts.delete(host);
    host.__thumbRender = null;
    host.shadowRoot?.replaceChildren();
  };

  if (eager) render();
  else if (typeof IntersectionObserver !== 'undefined') getObserver().observe(host);
  else render();

  return frame;
}

/** 清空缩略图容器前调用：断开观察器并从动画宿主集合中释放 */
export function disposeThumbnails(container) {
  if (!container?.querySelectorAll) return 0;
  let count = 0;
  for (const frame of container.querySelectorAll('.thumb-frame')) {
    if (typeof frame.__thumbDispose === 'function') {
      frame.__thumbDispose();
      count += 1;
    }
  }
  return count;
}

export function clearThumbnailCache(prefix = '') {
  if (!prefix) {
    htmlCache.clear();
    return;
  }
  for (const key of [...htmlCache.keys()]) {
    if (key.startsWith(prefix)) htmlCache.delete(key);
  }
}

export function pauseThumbnailAnimations() {
  for (const host of animatedHosts) {
    try {
      host.shadowRoot?.querySelectorAll('svg').forEach((svg) => svg.pauseAnimations());
    } catch { /* ignore */ }
  }
}