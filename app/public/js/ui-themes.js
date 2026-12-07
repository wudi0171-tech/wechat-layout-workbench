// 可扩展全局界面主题注册表与明暗毛玻璃切换器（与正文排版换肤完全独立）
// 默认提供：晨光弥散（grove-light）与黑曜石暗黑（grove-dark）双态毛玻璃体系。
import { dom, showToast } from './core.js';

export const UI_THEME_STORAGE_KEY = 'daily-specimen-ui-theme';
export const DEFAULT_UI_THEME_ID = 'grove-light';

export const UI_THEMES = [
  {
    id: 'grove-light',
    index: 1,
    shortLabel: '晨光弥散',
    name: '晨光弥散毛玻璃',
    subtitle: '四色环境渐变 · 46% 轻透白卡 · 酸橙黄点缀',
    mode: 'light',
    themeColor: '#e7e8e3',
    swatches: ['#cbe5c5', '#fce9d6', '#ddf30d'],
    keywords: ['light', 'grove', 'cgms', 'glass', '浅色', '晨光', '弥散', '毛玻璃', '日间', '主题1']
  },
  {
    id: 'grove-dark',
    index: 2,
    shortLabel: '黑曜石暗黑',
    name: '黑曜石毛玻璃',
    subtitle: '暗黑玻璃层 · 局部高饱和色场 · 酸橙黄高光',
    mode: 'dark',
    themeColor: '#0d100f',
    swatches: ['#171c1b', '#ddf30d', '#ff5593'],
    keywords: ['dark', 'obsidian', 'hysh', 'night', '暗黑', '深色', '黑曜石', '毛玻璃', '夜间', '主题2']
  }
];

let activeThemeId = DEFAULT_UI_THEME_ID;
let bound = false;

export function getUiThemes() {
  return UI_THEMES.slice();
}

export function getUiTheme(id) {
  return UI_THEMES.find((t) => t.id === id) || UI_THEMES[0];
}

export function getCurrentUiTheme() {
  return getUiTheme(activeThemeId);
}

export function toggleLightDarkUiTheme({ persist = true, silent = false } = {}) {
  const nextId = activeThemeId === 'grove-dark' ? 'grove-light' : 'grove-dark';
  return applyUiTheme(nextId, { persist, silent });
}

export function registerUiTheme(theme) {
  if (!theme || typeof theme.id !== 'string' || !theme.id.trim()) return null;
  const id = theme.id.trim();
  const existingIdx = UI_THEMES.findIndex((t) => t.id === id);
  const index = existingIdx >= 0 ? UI_THEMES[existingIdx].index : UI_THEMES.length + 1;
  const entry = {
    id,
    index,
    shortLabel: String(theme.shortLabel || `主题 ${index}`),
    name: String(theme.name || id),
    subtitle: String(theme.subtitle || '自定义界面主题'),
    mode: theme.mode === 'dark' ? 'dark' : 'light',
    themeColor: String(theme.themeColor || '#e7e8e3'),
    swatches: Array.isArray(theme.swatches) && theme.swatches.length >= 2
      ? theme.swatches.slice(0, 3).map(String)
      : ['#cbe5c5', '#ddf30d'],
    keywords: Array.isArray(theme.keywords) ? theme.keywords.map(String) : []
  };
  if (existingIdx >= 0) UI_THEMES[existingIdx] = entry;
  else UI_THEMES.push(entry);
  renderThemeMenu();
  syncTriggerUI();
  return entry;
}

function readStoredThemeId() {
  try {
    const saved = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (saved && UI_THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // 隐私模式或禁用存储时静默回退
  }
  const attr = document.documentElement.getAttribute('data-ui-theme');
  if (attr && UI_THEMES.some((t) => t.id === attr)) return attr;
  return DEFAULT_UI_THEME_ID;
}

function writeStoredThemeId(id) {
  try {
    window.localStorage.setItem(UI_THEME_STORAGE_KEY, id);
  } catch {
    // 忽略存储配额或禁用错误
  }
}

function syncTriggerUI() {
  const theme = getCurrentUiTheme();
  const btn = dom.uiThemeBtn;
  if (!btn) return;
  if (dom.uiThemeLabel) dom.uiThemeLabel.textContent = theme.shortLabel;
  btn.title = `当前：${theme.name}（点击切换亮/暗毛玻璃主题）`;
  btn.setAttribute('aria-label', `切换界面主题，当前为${theme.name}`);
  btn.dataset.mode = theme.mode || 'light';
  const swA = btn.querySelector('.sw-a');
  const swB = btn.querySelector('.sw-b');
  if (swA && theme.swatches?.[0]) swA.style.backgroundColor = theme.swatches[0];
  if (swB && theme.swatches?.[1]) swB.style.backgroundColor = theme.swatches[1];
}

function syncMenuSelection() {
  const menu = dom.uiThemeMenu;
  if (!menu) return;
  menu.querySelectorAll('.ui-theme-option').forEach((item) => {
    const isActive = item.dataset.themeId === activeThemeId;
    item.classList.toggle('is-active', isActive);
    item.setAttribute('aria-checked', isActive ? 'true' : 'false');
    const badge = item.querySelector('.ui-theme-opt-check');
    if (badge) badge.hidden = !isActive;
  });
}

export function applyUiTheme(id, { persist = true, silent = false } = {}) {
  const theme = getUiTheme(id);
  const changed = activeThemeId !== theme.id;
  activeThemeId = theme.id;

  document.documentElement.setAttribute('data-ui-theme', theme.id);
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor && theme.themeColor) {
    metaThemeColor.setAttribute('content', theme.themeColor);
  }
  if (persist) writeStoredThemeId(theme.id);

  syncTriggerUI();
  syncMenuSelection();

  if (changed) {
    window.dispatchEvent(new CustomEvent('studio:ui-theme-change', { detail: { theme } }));
  }
  if (!silent) {
    showToast(`已切换至${theme.name}`, 'success');
  }
  return theme;
}

export function isThemeMenuOpen() {
  return Boolean(dom.uiThemeMenu && !dom.uiThemeMenu.hidden);
}

export function closeThemeMenu({ restoreFocus = false } = {}) {
  if (!dom.uiThemeMenu || dom.uiThemeMenu.hidden) return;
  dom.uiThemeMenu.hidden = true;
  dom.uiThemeBtn?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) dom.uiThemeBtn?.focus();
}

function positionThemeMenu() {
  const menu = dom.uiThemeMenu;
  const btn = dom.uiThemeBtn;
  if (!menu || !btn) return;
  const rect = btn.getBoundingClientRect();
  const width = menu.offsetWidth || 264;
  const maxLeft = Math.max(8, window.innerWidth - width - 8);
  const left = Math.min(maxLeft, Math.max(8, rect.right - width));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(rect.bottom + 6)}px`;
}

export function openThemeMenu() {
  const menu = dom.uiThemeMenu;
  if (!menu) return;
  if (!menu.childElementCount) renderThemeMenu();
  syncMenuSelection();
  menu.hidden = false;
  dom.uiThemeBtn?.setAttribute('aria-expanded', 'true');
  positionThemeMenu();
}

export function renderThemeMenu() {
  const menu = dom.uiThemeMenu;
  if (!menu) return;
  menu.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'ui-theme-menu-head';
  const headTitle = document.createElement('span');
  headTitle.className = 'ui-theme-menu-title';
  headTitle.textContent = '界面外观';
  const headHint = document.createElement('span');
  headHint.className = 'ui-theme-menu-meta';
  headHint.textContent = `${UI_THEMES.length} 套毛玻璃`;
  head.append(headTitle, headHint);
  menu.appendChild(head);

  const list = document.createElement('div');
  list.className = 'ui-theme-menu-list';
  for (const theme of UI_THEMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ui-theme-option${theme.id === activeThemeId ? ' is-active' : ''}`;
    btn.setAttribute('role', 'menuitemradio');
    btn.setAttribute('aria-checked', theme.id === activeThemeId ? 'true' : 'false');
    btn.dataset.themeId = theme.id;

    const swatches = document.createElement('span');
    swatches.className = 'ui-theme-opt-swatches';
    swatches.setAttribute('aria-hidden', 'true');
    for (const hex of theme.swatches.slice(0, 3)) {
      const dot = document.createElement('i');
      dot.style.backgroundColor = hex;
      swatches.appendChild(dot);
    }

    const main = document.createElement('span');
    main.className = 'ui-theme-opt-main';
    const title = document.createElement('span');
    title.className = 'ui-theme-opt-title';
    title.textContent = theme.name;
    const sub = document.createElement('span');
    sub.className = 'ui-theme-opt-sub';
    sub.textContent = theme.subtitle;
    main.append(title, sub);

    const check = document.createElement('span');
    check.className = 'ui-theme-opt-check';
    check.textContent = '当前';
    check.hidden = theme.id !== activeThemeId;

    btn.append(swatches, main, check);
    btn.addEventListener('click', () => {
      applyUiTheme(theme.id, { persist: true, silent: false });
      closeThemeMenu({ restoreFocus: true });
    });
    list.appendChild(btn);
  }
  menu.appendChild(list);

  const foot = document.createElement('div');
  foot.className = 'ui-theme-menu-foot';
  foot.textContent = '仅切换工作台外壳，375px 正文纸面保持日光原色';
  menu.appendChild(foot);
}

export function bindUiThemes() {
  applyUiTheme(readStoredThemeId(), { persist: false, silent: true });
  renderThemeMenu();

  if (bound) return;
  bound = true;

  window.__dailySpecimenThemes = Object.freeze({
    list: getUiThemes,
    get: getCurrentUiTheme,
    set: (id, opts) => applyUiTheme(id, opts),
    toggle: (opts) => toggleLightDarkUiTheme(opts),
    register: registerUiTheme
  });

  dom.uiThemeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isThemeMenuOpen()) closeThemeMenu();
    else openThemeMenu();
  });

  document.addEventListener('pointerdown', (e) => {
    if (!isThemeMenuOpen()) return;
    if (dom.uiThemeMenu?.contains(e.target) || dom.uiThemeBtn?.contains(e.target)) return;
    closeThemeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (!isThemeMenuOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeThemeMenu({ restoreFocus: true });
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const options = [...(dom.uiThemeMenu?.querySelectorAll('.ui-theme-option') || [])];
      if (!options.length) return;
      e.preventDefault();
      const idx = options.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown'
        ? (idx + 1) % options.length
        : (idx <= 0 ? options.length - 1 : idx - 1);
      options[next]?.focus();
    }
  }, true);

  window.addEventListener('resize', () => closeThemeMenu());
}
