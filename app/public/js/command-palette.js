// ⌘K 命令面板：分区结果 + 上下文感知 + 原生编辑快捷键放行。
import { dom, showToast, state } from './core.js';
import { openDocument, newDocument, duplicateCurrentDoc } from './documents.js';
import { applyTemplate, setLayout, setMode } from './persistence.js';
import { switchView } from './views.js';
import { copyFullArticle } from './clipboard.js';
import { openTemplateGallery, templateInitials } from './gallery.js';
import { addBlockToCanvas } from './canvas.js';
import { featureApi } from './features-api.js';
import { applyUiTheme, getCurrentUiTheme, getUiThemes } from './ui-themes.js';

let paletteItems = [];
let activeIndex = 0;
let isOpen = false;
let returnFocus = null;

const ACTION_PINYIN = {
  import: 'drwb',
  newdoc: 'xj',
  saveas: 'lcb',
  lint: 'fbqtj',
  copy: 'fzqw',
  mode: 'qhgzh',
  dark: 'ahyl',
  shortcuts: 'kjj',
  templates: 'wdbd',
  gallery: 'mbh',
  home: 'sy',
  docs: 'wg',
  editor: 'bq'
};

function isEditorActive() {
  return state.activeView === 'editor';
}

function buildActions() {
  const featureCommands = (featureApi.getCommands?.() || []).map((command) => ({
    id: command.id,
    label: command.label,
    hint: command.hint || '',
    initials: (command.keywords || []).join(' '),
    editorOnly: Boolean(command.editorOnly),
    run: () => command.run()
  }));

  const builtIn = [
    { id: 'import', label: '导入文本', hint: '粘贴纯文本或 Markdown，一键排版', editorOnly: false, run: () => switchView('autoformat') },
    { id: 'newdoc', label: '新建空白文稿', hint: '从空白画布开始', editorOnly: true, run: () => newDocument() },
    { id: 'saveas', label: '另存为副本', hint: '复制当前画布为一篇新文稿', editorOnly: true, run: () => duplicateCurrentDoc() },
    { id: 'copy', label: '复制全文', hint: '复制当前文稿富文本（图片内嵌）', editorOnly: true, run: () => copyFullArticle() },
    { id: 'mode', label: state.mode === 'wechat' ? '切换为小红书卡片' : '切换为公众号长文', hint: '切换当前文稿的排版模式', editorOnly: true, run: () => setMode(state.mode === 'wechat' ? 'xhs' : 'wechat') },
    { id: 'dark', label: state.layout.darkPreview ? '关闭暗黑预览' : '切换暗黑预览', hint: '模拟微信暗黑模式自动反色', editorOnly: true, run: () => setLayout({ darkPreview: !state.layout.darkPreview }, { rerender: false }) },
    { id: 'gallery', label: '模板画廊', hint: '浏览 14 套整篇模板', editorOnly: false, run: () => openTemplateGallery({ source: isEditorActive() ? 'editor' : 'home' }) },
    { id: 'shortcuts', label: '快捷键说明', hint: '查看全部键盘快捷键', editorOnly: false, run: () => window.dispatchEvent(new CustomEvent('studio:open-shortcuts')) },
    { id: 'home', label: '回到首页', hint: '继续写作 / 最近文稿 / 工具', editorOnly: false, run: () => switchView('home') },
    { id: 'docs', label: '打开文稿列表', hint: '搜索、筛选和整理全部文稿', editorOnly: false, run: () => switchView('docs') },
    { id: 'editor', label: '打开编辑器', hint: '继续编辑当前文稿', editorOnly: false, run: () => switchView('editor') }
  ];

  const activeThemeId = getCurrentUiTheme().id;
  const themeActions = getUiThemes().map((theme) => ({
    id: `ui-theme:${theme.id}`,
    label: `切换主题：${theme.shortLabel} · ${theme.name}`,
    hint: theme.id === activeThemeId ? `${theme.subtitle}（当前使用）` : theme.subtitle,
    initials: ['zt', 'theme', 'zhuti', 'qiehuan', ...(theme.keywords || [])].join(' '),
    editorOnly: false,
    run: () => applyUiTheme(theme.id)
  }));

  const seen = new Set(featureCommands.map((c) => c.id));
  return [...featureCommands, ...builtIn.filter((a) => !seen.has(a.id)), ...themeActions];
}

function matchText(haystack, query) {
  return String(haystack || '').toLowerCase().includes(query.toLowerCase());
}

function collectDocs(query) {
  const docs = (state.homeData?.docs?.length ? state.homeData.docs : state.archives) || [];
  const seen = new Set();
  const items = [];
  for (const doc of docs) {
    if (!doc?.id || seen.has(doc.id)) continue;
    seen.add(doc.id);
    if (query && !matchText(doc.title, query)) continue;
    items.push({
      type: 'doc',
      label: doc.title || '未命名文章',
      hint: `${doc.mode === 'xhs' ? '小红书' : '公众号'} · ${Number(doc.blockCount ?? doc.blocks?.length ?? 0)} 块`,
      run: () => openDocument(doc.id)
    });
  }
  return items;
}

function collectComponents(query) {
  if (!query) return [];
  return (state.components || [])
    .filter((comp) => matchText(comp.name, query) || matchText(comp.description, query))
    .slice(0, 8)
    .map((comp) => ({
      type: 'component',
      label: comp.name,
      hint: '插入当前画布',
      editorOnly: true,
      run: async () => {
        const ok = await switchView('editor', { fromRoute: true });
        if (ok === false) return;
        addBlockToCanvas(comp.id);
      }
    }));
}

function collectTemplates(query) {
  if (!query) return [];
  return (state.templates || [])
    .filter((tpl) => {
      const initials = templateInitials(tpl.id);
      return matchText(tpl.name, query) || (initials && matchText(initials, query)) || matchText(tpl.style, query);
    })
    .slice(0, 8)
    .map((tpl) => ({
      type: 'template',
      label: tpl.name,
      hint: `${tpl.style || '整篇模板'} · 套用`,
      editorOnly: true,
      run: async () => {
        const ok = await switchView('editor', { fromRoute: true });
        if (ok === false) return;
        applyTemplate(tpl.id);
      }
    }));
}

function collectActions(query) {
  const actions = buildActions();
  if (!query) return actions.filter((a) => ['import', 'lint', 'copy', 'dark'].includes(a.id));
  return actions.filter((action) => {
    const pinyin = ACTION_PINYIN[action.id] || action.initials || '';
    return matchText(action.label, query) || matchText(action.hint, query) || (pinyin && matchText(pinyin, query));
  });
}

function buildPaletteItems(query) {
  const q = query.trim();
  if (!q) {
    return [
      ...collectDocs('').slice(0, 3).map((item) => ({ ...item, section: '最近文稿' })),
      ...collectActions('').map((item) => ({ ...item, section: '常用动作' }))
    ];
  }
  return [
    ...collectDocs(q).slice(0, 6).map((item) => ({ ...item, section: '文稿' })),
    ...collectComponents(q).map((item) => ({ ...item, section: '组件' })),
    ...collectTemplates(q).map((item) => ({ ...item, section: '模板' })),
    ...collectActions(q).map((item) => ({ ...item, section: '动作' }))
  ];
}

function renderResults() {
  const results = dom.cmdkResults;
  if (!results) return;
  results.innerHTML = '';
  if (!paletteItems.length) {
    results.innerHTML = '<div class="cmdk-empty">没有匹配结果。试试搜索文稿标题、组件名或动作。</div>';
    if (dom.cmdkCount) dom.cmdkCount.textContent = '0 条';
    return;
  }
  if (dom.cmdkCount) dom.cmdkCount.textContent = `${paletteItems.length} 条`;

  let currentSection = '';
  paletteItems.forEach((item, index) => {
    if (item.section !== currentSection) {
      currentSection = item.section;
      const label = document.createElement('div');
      label.className = 'cmdk-section-label';
      label.textContent = currentSection;
      results.appendChild(label);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cmdk-item${index === activeIndex ? ' is-active' : ''}`;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', index === activeIndex ? 'true' : 'false');
    btn.dataset.index = String(index);

    const main = document.createElement('span');
    main.className = 'cmdk-item-main';
    const title = document.createElement('span');
    title.className = 'cmdk-item-title';
    title.textContent = item.label;
    main.appendChild(title);
    if (item.hint) {
      const hint = document.createElement('span');
      hint.className = 'cmdk-item-hint';
      hint.textContent = item.hint;
      main.appendChild(hint);
    }
    btn.appendChild(main);

    if (item.editorOnly && !isEditorActive()) {
      const side = document.createElement('span');
      side.className = 'cmdk-item-side';
      side.textContent = '将打开当前文稿';
      btn.appendChild(side);
    }

    btn.addEventListener('pointermove', () => {
      if (activeIndex === index) return;
      activeIndex = index;
      syncActive();
    });
    btn.addEventListener('click', () => runItem(index));
    results.appendChild(btn);
  });
  syncActive(false);
}

function syncActive(scroll = true) {
  const results = dom.cmdkResults;
  if (!results) return;
  const nodes = results.querySelectorAll('.cmdk-item');
  nodes.forEach((node, i) => {
    const active = i === activeIndex;
    node.classList.toggle('is-active', active);
    node.setAttribute('aria-selected', active ? 'true' : 'false');
    if (active && scroll) node.scrollIntoView({ block: 'nearest' });
  });
}

async function runItem(index) {
  const item = paletteItems[index];
  if (!item) return;
  if (item.editorOnly && !isEditorActive() && !state.currentDocId && !state.blocks.length) {
    showToast('当前还没有可编辑的文稿，先导入或新建一篇', 'error');
    return;
  }
  closePalette();
  try {
    if (item.editorOnly && !isEditorActive()) {
      const ok = await switchView('editor', { fromRoute: true });
      if (ok === false) return;
    }
    await item.run();
  } catch (err) {
    showToast(`命令执行失败：${err.message}`, 'error');
  }
}

function refresh(query) {
  paletteItems = buildPaletteItems(query);
  activeIndex = 0;
  renderResults();
}

export function openPalette() {
  if (!dom.commandPalette || isOpen) return;
  isOpen = true;
  returnFocus = document.activeElement;
  dom.commandPalette.hidden = false;
  if (dom.cmdkInput) dom.cmdkInput.value = '';
  refresh('');
  requestAnimationFrame(() => dom.cmdkInput?.focus());
}

export function closePalette() {
  if (!dom.commandPalette || !isOpen) return;
  isOpen = false;
  dom.commandPalette.hidden = true;
  if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
  returnFocus = null;
}

export function togglePalette() {
  if (isOpen) closePalette();
  else openPalette();
}

export function isPaletteOpen() {
  return isOpen;
}

export function bindCommandPalette() {
  if (!dom.commandPalette) return;
  dom.cmdkBtn?.addEventListener('click', openPalette);
  dom.cmdkClose?.addEventListener('click', closePalette);
  dom.commandPalette.addEventListener('click', (e) => {
    if (e.target === dom.commandPalette) closePalette();
  });

  dom.cmdkInput?.addEventListener('input', (e) => refresh(e.target.value));
  dom.cmdkInput?.addEventListener('keydown', (e) => {
    // 只处理面板导航键；Ctrl+C / Ctrl+V / Ctrl+Z / Ctrl+A 等原生编辑快捷键一律放行
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!paletteItems.length) return;
      activeIndex = (activeIndex + 1) % paletteItems.length;
      syncActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!paletteItems.length) return;
      activeIndex = (activeIndex - 1 + paletteItems.length) % paletteItems.length;
      syncActive();
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      runItem(activeIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePalette();
    }
  });
}

